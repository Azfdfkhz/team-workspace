-- 0007 — Hapus tugas / project + nama project tidak boleh ganda (hasil QA)
-- Isi   : 1) project dengan nama ganda DIGABUNG lalu dihapus (tugasnya dipindah ke project tertua), lalu index unik
--            (per workspace, tanpa membedakan huruf besar/kecil & spasi di ujung);
--         2) create_project  — tambah project, menolak nama ganda dengan pesan jelas;
--         3) delete_project  — hapus project (tugas dipertahankan "Tanpa project", atau ikut dihapus bila diminta);
--         4) delete_task     — hapus tugas permanen (checklist, komentar, submission, assignee ikut terhapus oleh FK cascade).
-- Hak   : hanya Leader / Management. Semua dicatat di activity log (task.deleted, project.created, project.deleted).
-- Perhatian: langkah 1 MENGHAPUS baris project ganda yang sudah ada. Tidak ada tugas yang hilang (dipindah dulu).
-- Rollback: drop index projects_ws_name_uniq; drop function create_project, delete_project, delete_task;
--           (project yang sudah terhapus tidak dapat dikembalikan).

-- Trigger arsip (0005) memblokir update tugas yang diarsipkan. Beri pengecualian lewat variabel sesi khusus,
-- hanya dipakai oleh fungsi/langkah di bawah ini (memindah tugas arsip ke project lain / "Tanpa project").
create or replace function guard_archived_task() returns trigger language plpgsql as $$
begin
  if old.archived_at is not null and new.archived_at is not null
     and coalesce(current_setting('app.bypass_archive_guard', true), '') <> '1' then
    raise exception 'Task is archived and cannot be changed'; end if;
  return new; end $$;

-- ---------- 1) gabungkan project ganda yang sudah ada ----------
do $$
begin
  perform set_config('app.bypass_archive_guard', '1', true);
  update tasks t set project_id = d.keeper
  from (
    select id, first_value(id) over w as keeper, row_number() over w as rn
    from projects window w as (partition by workspace_id, lower(btrim(name)) order by created_at, id)
  ) d
  where t.project_id = d.id and d.rn > 1;
  delete from projects p using (
    select id, row_number() over (partition by workspace_id, lower(btrim(name)) order by created_at, id) as rn from projects
  ) d where p.id = d.id and d.rn > 1;
  perform set_config('app.bypass_archive_guard', '', true);
end $$;

create unique index if not exists projects_ws_name_uniq on projects (workspace_id, lower(btrim(name)));

-- ---------- 2) tambah project ----------
create or replace function create_project(p_name text, p_description text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare ws uuid; n text := btrim(coalesce(p_name, '')); new_id uuid;
begin
  select workspace_id into ws from workspace_members
    where user_id = auth.uid() and status = 'active' and role in ('leader','management') limit 1;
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

-- ---------- 3) hapus project ----------
create or replace function delete_project(p_project uuid, p_with_tasks boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare k projects; n int;
begin
  select * into k from projects where id = p_project for update;
  if not found then raise exception 'Project not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  select count(*) into n from tasks where project_id = p_project;
  if p_with_tasks then
    delete from tasks where project_id = p_project;
  else
    perform set_config('app.bypass_archive_guard', '1', true);
    update tasks set project_id = null where project_id = p_project;
    perform set_config('app.bypass_archive_guard', '', true);
  end if;
  delete from projects where id = p_project;
  perform _log(k.workspace_id, 'project.deleted', 'project', p_project,
    jsonb_build_object('name', k.name, 'tasks', n, 'tasks_deleted', p_with_tasks));
end $$;

-- ---------- 4) hapus tugas ----------
create or replace function delete_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks;
begin
  select * into k from tasks where id = p_task for update;
  if not found then raise exception 'Task not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  delete from tasks where id = p_task;
  perform _log(k.workspace_id, 'task.deleted', 'task', p_task, jsonb_build_object('title', k.title));
end $$;

revoke execute on function create_project(text, text), delete_project(uuid, boolean), delete_task(uuid) from public, anon;
grant execute on function create_project(text, text), delete_project(uuid, boolean), delete_task(uuid) to authenticated;
