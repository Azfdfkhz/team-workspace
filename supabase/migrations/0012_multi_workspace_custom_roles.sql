-- 0012 — Dua workspace + role kustom (Leader / 3D Asset / Script Develop) + hak per role
-- Isi:
--  1) Tabel workspace_roles: nama role dibuat/diubah/dihapus oleh Leader. Tiap role punya 3 hak:
--     lihat semua tugas, tambah tugas, hapus tugas. Role "Leader" (is_leader) selalu punya semua hak dan tetap yang berkuasa
--     (undang anggota, ubah role, integrasi Drive, transfer kepemilikan, pengaturan workspace).
--  2) Role awal tiap workspace: Leader, 3D Asset, Script Develop (3D Asset & Script Develop setara).
--  3) Banyak workspace: tabel user_active_workspace menyimpan workspace yang sedang dibuka. Semua RLS/RPC lama otomatis
--     hanya melihat workspace aktif lewat _active_ws() (tidak perlu mengubah tiap query aplikasi).
--  4) Kolom enum workspace_members.role tetap ada sebagai "tingkat" yang dihitung otomatis dari role kustom:
--     is_leader -> 'leader'; can_view_all -> 'management'; selain itu 'member'. Kode lama yang memakai has_role() tetap jalan.
-- Data lama: Leader tetap Leader. Management & Member lama dimasukkan ke role pertama non-Leader (3D Asset); Leader dapat
--     memindahkannya di halaman Team. Aman dijalankan sekali. Rollback: lihat bagian bawah file.

-- ---------- 1) tabel ----------
create table if not exists workspace_roles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  is_leader boolean not null default false,
  can_view_all boolean not null default true,
  can_create_task boolean not null default true,
  can_delete_task boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create unique index if not exists workspace_roles_name_uniq on workspace_roles (workspace_id, lower(btrim(name)));
create unique index if not exists workspace_roles_one_leader on workspace_roles (workspace_id) where is_leader;
alter table workspace_roles enable row level security;

alter table workspace_members add column if not exists role_id uuid references workspace_roles(id);
alter table workspace_invitations add column if not exists role_id uuid references workspace_roles(id) on delete set null;

create table if not exists user_active_workspace (
  user_id uuid primary key references profiles on delete cascade,
  workspace_id uuid not null references workspaces on delete cascade
);
alter table user_active_workspace enable row level security;   -- tanpa policy: hanya lewat fungsi

-- ---------- 2) fungsi pembantu ----------
create or replace function _active_ws() returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select a.workspace_id from user_active_workspace a
       join workspace_members m on m.workspace_id = a.workspace_id and m.user_id = a.user_id and m.status = 'active'
      where a.user_id = auth.uid()),
    (select workspace_id from workspace_members where user_id = auth.uid() and status = 'active' order by joined_at limit 1)) $$;

create or replace function has_perm(ws uuid, perm text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(ws = _active_ws(), false) and exists (
    select 1 from workspace_members m join workspace_roles r on r.id = m.role_id
     where m.workspace_id = ws and m.user_id = auth.uid() and m.status = 'active'
       and (r.is_leader or case perm when 'view_all' then r.can_view_all when 'create' then r.can_create_task
                                     when 'delete' then r.can_delete_task else false end)) $$;

-- is_active_member / has_role kini hanya berlaku di workspace AKTIF
create or replace function is_active_member(ws uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(ws = _active_ws(), false) and exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid() and status = 'active') $$;
create or replace function has_role(ws uuid, roles member_role[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(ws = _active_ws(), false) and exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid() and status = 'active' and role = any(roles)) $$;
create or replace function can_view_task(t uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tasks k where k.id = t and (has_perm(k.workspace_id, 'view_all') or is_task_assignee(k.id))) $$;

-- ---------- 3) tingkat (enum) dihitung dari role kustom ----------
create or replace function _sync_member_tier() returns trigger language plpgsql as $$
declare r workspace_roles;
begin
  if new.role_id is not null then
    select * into r from workspace_roles where id = new.role_id;
    if not found or r.workspace_id <> new.workspace_id then raise exception 'Role bukan milik workspace ini'; end if;
    new.role := (case when r.is_leader then 'leader' when r.can_view_all then 'management' else 'member' end)::member_role;
  end if;
  return new; end $$;
drop trigger if exists a_sync_member_tier on workspace_members;
create trigger a_sync_member_tier before insert or update on workspace_members for each row execute function _sync_member_tier();

create or replace function _sync_invite_tier() returns trigger language plpgsql as $$
declare r workspace_roles;
begin
  if new.role_id is not null then
    select * into r from workspace_roles where id = new.role_id;
    if not found or r.workspace_id <> new.workspace_id then raise exception 'Role bukan milik workspace ini'; end if;
    if r.is_leader then raise exception 'Role Leader tidak dapat diundang; gunakan transfer kepemilikan'; end if;
    new.role := (case when r.can_view_all then 'management' else 'member' end)::member_role;
  end if;
  return new; end $$;
drop trigger if exists a_sync_invite_tier on workspace_invitations;
create trigger a_sync_invite_tier before insert or update on workspace_invitations for each row execute function _sync_invite_tier();

create or replace function _resync_role_members() returns trigger language plpgsql as $$
begin
  update workspace_members set role_id = role_id where role_id = new.id; return new; end $$;
drop trigger if exists z_resync_members on workspace_roles;
create trigger z_resync_members after update on workspace_roles for each row
  when (old.can_view_all is distinct from new.can_view_all) execute function _resync_role_members();

-- ---------- 4) data awal ----------
create or replace function _seed_roles(ws uuid) returns void language sql security definer set search_path = public as $$
  insert into workspace_roles (workspace_id, name, is_leader, position) values (ws, 'Leader', true, 0)
  on conflict do nothing;
  insert into workspace_roles (workspace_id, name, position) values (ws, '3D Asset', 1), (ws, 'Script Develop', 2)
  on conflict do nothing $$;

do $$ declare w record; d uuid; l uuid; begin
  for w in select id from workspaces loop
    perform _seed_roles(w.id);
    select id into l from workspace_roles where workspace_id = w.id and is_leader;
    select id into d from workspace_roles where workspace_id = w.id and not is_leader order by position limit 1;
    update workspace_members set role_id = case when role = 'leader' then l else d end where workspace_id = w.id and role_id is null;
    update workspace_invitations set role_id = d where workspace_id = w.id and role_id is null and status = 'pending';
  end loop; end $$;

-- ---------- 5) policy ----------
drop policy if exists wr_read on workspace_roles;
create policy wr_read on workspace_roles for select using (is_active_member(workspace_id));
grant select on workspace_roles to authenticated;

drop policy if exists task_insert on tasks;
create policy task_insert on tasks for insert with check (has_perm(workspace_id, 'create') and created_by = auth.uid());

-- ---------- 6) RPC workspace & role ----------
create or replace function create_workspace(p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid; u record; l uuid; n text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if n = '' or length(n) > 80 then raise exception 'Nama workspace wajib diisi (maks 80 karakter)'; end if;
  select id, email, raw_user_meta_data into u from auth.users where id = auth.uid();
  insert into profiles (id, email, display_name) values (u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)))
    on conflict (id) do nothing;
  if exists (select 1 from workspace_members where user_id = auth.uid() and status = 'active')
     and not exists (select 1 from workspace_members where user_id = auth.uid() and status = 'active' and role = 'leader') then
    raise exception 'Hanya Leader yang dapat membuat workspace baru'; end if;
  insert into workspaces (name, created_by) values (n, auth.uid()) returning id into ws;
  perform _seed_roles(ws);
  select id into l from workspace_roles where workspace_id = ws and is_leader;
  insert into workspace_members (workspace_id, user_id, role, role_id) values (ws, auth.uid(), 'leader', l);
  insert into user_active_workspace (user_id, workspace_id) values (auth.uid(), ws)
    on conflict (user_id) do update set workspace_id = excluded.workspace_id;
  perform _log(ws, 'workspace.created', 'workspace', ws);
  return ws; end $$;

create or replace function accept_invitation(p_token text) returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare inv workspace_invitations; u record; rid uuid;
begin
  select id, email, raw_user_meta_data into u from auth.users where id = auth.uid();
  insert into profiles (id, email, display_name) values (u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)))
    on conflict (id) do nothing;
  select * into inv from workspace_invitations where token_hash = encode(digest(p_token,'sha256'),'hex') for update;
  if not found or inv.status <> 'pending' or inv.expires_at < now() then raise exception 'Invalid or expired invitation'; end if;
  if lower(inv.email) <> lower(auth.jwt()->>'email') then raise exception 'Invitation was issued to a different email'; end if;
  rid := coalesce(inv.role_id, (select id from workspace_roles where workspace_id = inv.workspace_id and not is_leader order by position limit 1));
  insert into workspace_members (workspace_id, user_id, role, role_id) values (inv.workspace_id, auth.uid(), inv.role, rid)
    on conflict (workspace_id, user_id) do update set role_id = excluded.role_id, role = excluded.role, status = 'active';
  insert into user_active_workspace (user_id, workspace_id) values (auth.uid(), inv.workspace_id)
    on conflict (user_id) do update set workspace_id = excluded.workspace_id;
  update workspace_invitations set status='accepted', accepted_by=auth.uid(), accepted_at=now() where id = inv.id;
  perform _log(inv.workspace_id, 'invitation.accepted', 'invitation', inv.id); return inv.workspace_id; end $$;

create or replace function transfer_ownership(p_new_leader uuid) returns void language plpgsql security definer set search_path = public as $$
declare ws uuid; lr uuid; old_r uuid; new_r uuid;
begin
  ws := _active_ws();
  if ws is null or not exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid() and role = 'leader' and status = 'active')
    then raise exception 'Only the Leader can transfer ownership'; end if;
  if p_new_leader = auth.uid() or not exists (select 1 from workspace_members where workspace_id = ws and user_id = p_new_leader and status = 'active')
    then raise exception 'Target must be another active member'; end if;
  select id into lr from workspace_roles where workspace_id = ws and is_leader;
  select role_id into new_r from workspace_members where workspace_id = ws and user_id = p_new_leader;
  -- Leader lama menerima role anggota baru (bertukar); bila kosong, role non-Leader pertama
  old_r := coalesce(new_r, (select id from workspace_roles where workspace_id = ws and not is_leader order by position limit 1));
  perform set_config('app.transfer', 'on', true);
  update workspace_members set role_id = old_r where workspace_id = ws and user_id = auth.uid();
  update workspace_members set role_id = lr where workspace_id = ws and user_id = p_new_leader;
  perform _log(ws, 'workspace.ownership_transferred', 'workspace', ws, jsonb_build_object('to', p_new_leader)); end $$;

create or replace function set_active_workspace(p_ws uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from workspace_members where workspace_id = p_ws and user_id = auth.uid() and status = 'active')
    then raise exception 'Anda bukan anggota workspace ini'; end if;
  insert into user_active_workspace (user_id, workspace_id) values (auth.uid(), p_ws)
    on conflict (user_id) do update set workspace_id = excluded.workspace_id; end $$;

create or replace function my_workspaces() returns table (id uuid, name text, role_name text, is_leader boolean, is_active boolean)
language sql stable security definer set search_path = public as $$
  select w.id, w.name, r.name, coalesce(r.is_leader, m.role = 'leader'), w.id = _active_ws()
    from workspace_members m join workspaces w on w.id = m.workspace_id left join workspace_roles r on r.id = m.role_id
   where m.user_id = auth.uid() and m.status = 'active' order by w.created_at $$;

create or replace function create_role(p_name text, p_view_all boolean, p_create boolean, p_delete boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); n text := btrim(coalesce(p_name, '')); rid uuid;
begin
  if ws is null or not has_role(ws, array['leader']::member_role[]) then raise exception 'Hanya Leader yang dapat mengelola role'; end if;
  if n = '' or length(n) > 40 then raise exception 'Nama role wajib diisi (maks 40 karakter)'; end if;
  insert into workspace_roles (workspace_id, name, can_view_all, can_create_task, can_delete_task, position)
    values (ws, n, coalesce(p_view_all, false), coalesce(p_create, false), coalesce(p_delete, false),
            coalesce((select max(position) from workspace_roles where workspace_id = ws), 0) + 1) returning id into rid;
  perform _log(ws, 'role.created', 'workspace', ws, jsonb_build_object('name', n));
  return rid;
exception when unique_violation then raise exception 'Nama role sudah dipakai'; end $$;

create or replace function update_role(p_role uuid, p_name text, p_view_all boolean, p_create boolean, p_delete boolean) returns void
language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); n text := btrim(coalesce(p_name, '')); r workspace_roles;
begin
  if ws is null or not has_role(ws, array['leader']::member_role[]) then raise exception 'Hanya Leader yang dapat mengelola role'; end if;
  select * into r from workspace_roles where id = p_role and workspace_id = ws;
  if not found then raise exception 'Role tidak ditemukan'; end if;
  if n = '' or length(n) > 40 then raise exception 'Nama role wajib diisi (maks 40 karakter)'; end if;
  if r.is_leader then
    update workspace_roles set name = n where id = p_role;            -- hak Leader tidak dapat dikurangi
  else
    update workspace_roles set name = n, can_view_all = coalesce(p_view_all, false), can_create_task = coalesce(p_create, false),
      can_delete_task = coalesce(p_delete, false) where id = p_role;
  end if;
  perform _log(ws, 'role.updated', 'workspace', ws, jsonb_build_object('role', n));
exception when unique_violation then raise exception 'Nama role sudah dipakai'; end $$;

create or replace function delete_role(p_role uuid) returns void language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); r workspace_roles;
begin
  if ws is null or not has_role(ws, array['leader']::member_role[]) then raise exception 'Hanya Leader yang dapat mengelola role'; end if;
  select * into r from workspace_roles where id = p_role and workspace_id = ws;
  if not found then raise exception 'Role tidak ditemukan'; end if;
  if r.is_leader then raise exception 'Role Leader tidak dapat dihapus'; end if;
  if exists (select 1 from workspace_members where role_id = p_role) then raise exception 'Role masih dipakai anggota; pindahkan anggotanya dulu'; end if;
  delete from workspace_roles where id = p_role;
  perform _log(ws, 'role.deleted', 'workspace', ws, jsonb_build_object('role', r.name)); end $$;

create or replace function set_member_role(p_user uuid, p_role uuid) returns void language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); r workspace_roles;
begin
  if ws is null or not has_role(ws, array['leader']::member_role[]) then raise exception 'Hanya Leader yang dapat mengubah role'; end if;
  select * into r from workspace_roles where id = p_role and workspace_id = ws;
  if not found then raise exception 'Role tidak ditemukan'; end if;
  if r.is_leader then raise exception 'Gunakan transfer kepemilikan untuk menunjuk Leader baru'; end if;
  if exists (select 1 from workspace_members where workspace_id = ws and user_id = p_user and role = 'leader') then
    raise exception 'Role Leader hanya dapat diubah lewat transfer kepemilikan'; end if;
  update workspace_members set role_id = p_role where workspace_id = ws and user_id = p_user;
  if not found then raise exception 'Anggota tidak ditemukan'; end if;
  perform _log(ws, 'member.role_changed', 'workspace', ws, jsonb_build_object('user', p_user, 'role', r.name)); end $$;

-- hapus tugas: butuh hak "hapus tugas"
create or replace function delete_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks;
begin
  select * into k from tasks where id = p_task for update;
  if not found then raise exception 'Task not found'; end if;
  if not has_perm(k.workspace_id, 'delete') then raise exception 'Not allowed'; end if;
  delete from tasks where id = p_task;
  perform _log(k.workspace_id, 'task.deleted', 'task', p_task, jsonb_build_object('title', k.title));
end $$;

-- ---------- 7) fungsi lama: hanya workspace aktif ----------
create or replace function create_task(p_title text, p_description text, p_priority task_priority, p_due timestamptz,
  p_project uuid, p_assignees uuid[], p_checklist text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare ws uuid; tid uuid; u uuid; i text; pos int := 0;
begin
  ws := _active_ws();
  if ws is null or not has_perm(ws, 'create') then raise exception 'Not allowed'; end if;
  insert into tasks (workspace_id, title, description, priority, due_at, project_id, created_by, status)
  values (ws, p_title, p_description, p_priority, p_due, p_project, auth.uid(),
    case when coalesce(array_length(p_assignees,1),0) > 0 then 'todo'::task_status else 'not_started'::task_status end) returning id into tid;
  foreach u in array coalesce(p_assignees, '{}'::uuid[]) loop
    insert into task_assignees (workspace_id, task_id, user_id, assigned_by) values (ws, tid, u, auth.uid());
    perform _notify(ws, u, 'task.assigned', 'Tugas baru: ' || p_title, tid);
  end loop;
  foreach i in array coalesce(p_checklist, '{}'::text[]) loop
    pos := pos + 1; insert into task_checklist_items (workspace_id, task_id, title, position) values (ws, tid, i, pos);
  end loop;
  perform _log(ws, 'task.created', 'task', tid, jsonb_build_object('assignees', coalesce(array_length(p_assignees,1),0)));
  return tid; end $$;

create or replace function _my_ws() returns uuid language sql stable security definer set search_path = public as $$
  select workspace_id from workspace_members where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' limit 1 $$;

create or replace function drive_status()
returns table (connected boolean, account_email text, connected_at timestamptz, root_folder_id text)
language plpgsql stable security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  return query
    select true, i.account_email, i.connected_at, i.root_folder_id
    from workspace_integrations i where i.workspace_id = ws and i.provider = 'google_drive';
  if not found then
    return query select false, null::text, null::timestamptz, null::text;
  end if;
end $$;

create or replace function get_drive_connection()
returns table (encrypted_refresh_token text, root_folder_id text, account_email text)
language plpgsql stable security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  return query
    select i.encrypted_refresh_token, i.root_folder_id, i.account_email
    from workspace_integrations i where i.workspace_id = ws and i.provider = 'google_drive';
end $$;

create or replace function save_drive_connection(p_email text, p_encrypted_token text, p_root_folder text)
returns void language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members
    where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' and role = 'leader' limit 1;
  if ws is null then raise exception 'Only the Leader can configure integrations'; end if;
  if coalesce(trim(p_encrypted_token), '') = '' then raise exception 'Token is required'; end if;
  insert into workspace_integrations (workspace_id, provider, account_email, encrypted_refresh_token, root_folder_id, connected_by)
    values (ws, 'google_drive', p_email, p_encrypted_token, p_root_folder, auth.uid())
  on conflict (workspace_id, provider) do update
    set account_email = excluded.account_email,
        encrypted_refresh_token = excluded.encrypted_refresh_token,
        -- akun/folder baru boleh menimpa; bila folder tidak dikirim, pertahankan yang lama hanya jika akun sama
        root_folder_id = case when workspace_integrations.account_email is not distinct from excluded.account_email
                              then coalesce(excluded.root_folder_id, workspace_integrations.root_folder_id)
                              else excluded.root_folder_id end,
        connected_by = auth.uid(), connected_at = now(), updated_at = now();
  perform _log(ws, 'integration.drive_connected', 'workspace', ws);
end $$;

create or replace function disconnect_drive()
returns void language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  select workspace_id into ws from workspace_members
    where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' and role = 'leader' limit 1;
  if ws is null then raise exception 'Only the Leader can configure integrations'; end if;
  delete from workspace_integrations where workspace_id = ws and provider = 'google_drive';
  perform _log(ws, 'integration.drive_disconnected', 'workspace', ws);
end $$;

create or replace function create_folder(p_name text, p_tone text) returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid; fid uuid;
begin
  select workspace_id into ws from workspace_members where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' and role in ('leader','management') limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_name),'') = '' or length(trim(p_name)) > 60 then raise exception 'Folder name is required (max 60 characters)'; end if;
  if exists (select 1 from file_folders where workspace_id = ws and lower(name) = lower(trim(p_name))) then raise exception 'Folder name already exists'; end if;
  insert into file_folders (workspace_id, name, tone, position, created_by)
    values (ws, trim(p_name), case when p_tone in ('green','orange','blue','purple','gray') then p_tone else 'gray' end,
            coalesce((select max(position) from file_folders where workspace_id = ws), 0) + 1, auth.uid())
    returning id into fid;
  return fid;
end $$;

create or replace function create_project(p_name text, p_description text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare ws uuid; n text := btrim(coalesce(p_name, '')); new_id uuid;
begin
  select workspace_id into ws from workspace_members
    where workspace_id = _active_ws() and user_id = auth.uid() and status = 'active' and role in ('leader','management') limit 1;
  if ws is null then raise exception 'Not allowed'; end if;
  if n = '' then raise exception 'Project name is required'; end if;
  if length(n) > 120 then raise exception 'Project name is too long (max 120)'; end if;
  if exists (select 1 from projects where workspace_id = ws and lower(btrim(name)) = lower(n)) then
    raise exception 'Project name already exists'; end if;
  insert into projects (workspace_id, name, description, created_by)
    values (ws, n, nullif(btrim(coalesce(p_description, '')), ''), auth.uid()) returning id into new_id;
  perform _log(ws, 'project.created', 'project', new_id, jsonb_build_object('name', n));
  return new_id;
exception when unique_violation then raise exception 'Project name already exists'; end $$;

-- ---------- 8) hak eksekusi ----------
revoke execute on function _active_ws(), has_perm(uuid, text), _seed_roles(uuid), set_active_workspace(uuid), my_workspaces(),
  create_role(text, boolean, boolean, boolean), update_role(uuid, text, boolean, boolean, boolean), delete_role(uuid),
  set_member_role(uuid, uuid), delete_task(uuid), create_task(text, text, task_priority, timestamptz, uuid, uuid[], text[]),
  _sync_member_tier(), _sync_invite_tier(), _resync_role_members() from public, anon;
grant execute on function _active_ws(), has_perm(uuid, text), set_active_workspace(uuid), my_workspaces(),
  create_role(text, boolean, boolean, boolean), update_role(uuid, text, boolean, boolean, boolean), delete_role(uuid),
  set_member_role(uuid, uuid), delete_task(uuid), create_task(text, text, task_priority, timestamptz, uuid, uuid[], text[]) to authenticated;

-- Rollback (manual): drop trigger a_sync_member_tier on workspace_members; drop trigger a_sync_invite_tier on workspace_invitations;
--   kembalikan is_active_member/has_role/can_view_task/delete_task/create_workspace/accept_invitation/transfer_ownership ke 0001-0009;
--   drop table user_active_workspace; alter table workspace_members drop column role_id; drop table workspace_roles cascade.
