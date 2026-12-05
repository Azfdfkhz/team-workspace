-- 0005 — Task management completion (PRD v1.1.0 §3.4, §3.5, §3.10, §3.11)
-- Tujuan : edit tugas, ganti assignee, arsip/restore, CRUD checklist, komentar (tambah/edit/hapus) lewat RPC
--          sehingga otorisasi, activity log, dan notifikasi dibuat di DATABASE (bukan di frontend).
-- Tidak membuat ulang tabel/kolom 0001-0004. Satu kolom baru: task_comments.edited_at.
-- Rollback: drop function <nama>(...) untuk setiap fungsi di bawah; drop trigger archived_task_guard on tasks;
--           alter table task_comments drop column edited_at; create policy cm_insert (lihat 0001) bila ingin insert langsung lagi.
-- Tidak ada data yang dihapus oleh migration ini.

alter table task_comments add column if not exists edited_at timestamptz;

-- Tugas yang diarsipkan bersifat read-only di level database (status/isi tidak bisa diubah sampai di-restore).
create or replace function guard_archived_task() returns trigger language plpgsql as $$
begin
  if old.archived_at is not null and new.archived_at is not null then
    raise exception 'Task is archived and cannot be changed'; end if;
  return new; end $$;
drop trigger if exists archived_task_guard on tasks;
create trigger archived_task_guard before update on tasks for each row execute function guard_archived_task();

-- ---------- tugas ----------
create or replace function update_task(p_task uuid, p_title text, p_description text, p_priority task_priority,
  p_due timestamptz, p_project uuid) returns void language plpgsql security definer set search_path = public as $$
declare k tasks; ch text[] := '{}'; a record; t text := trim(coalesce(p_title,'')); d text := nullif(trim(coalesce(p_description,'')),'');
begin
  select * into k from tasks where id = p_task for update;
  if not found then raise exception 'Task not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  if t = '' then raise exception 'Title is required'; end if;
  if length(t) > 200 then raise exception 'Title is too long (max 200)'; end if;
  if k.title is distinct from t then ch := array_append(ch, 'title'); end if;
  if k.description is distinct from d then ch := array_append(ch, 'description'); end if;
  if k.priority is distinct from p_priority then ch := array_append(ch, 'priority'); end if;
  if k.due_at is distinct from p_due then ch := array_append(ch, 'due_at'); end if;
  if k.project_id is distinct from p_project then ch := array_append(ch, 'project'); end if;
  if array_length(ch,1) is null then return; end if;   -- tidak ada perubahan: tidak ada log/notifikasi ganda
  update tasks set title = t, description = d, priority = p_priority, due_at = p_due, project_id = p_project, updated_at = now() where id = p_task;
  for a in select user_id from task_assignees where task_id = p_task loop
    perform _notify(k.workspace_id, a.user_id, 'task.updated', 'Tugas diperbarui: ' || t, p_task); end loop;
  perform _log(k.workspace_id, 'task.updated', 'task', p_task, jsonb_build_object('fields', to_jsonb(ch))); end $$;

create or replace function set_task_assignees(p_task uuid, p_assignees uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks; ids uuid[]; u uuid; n_add int := 0; n_del int := 0;
begin
  select * into k from tasks where id = p_task for update;
  if not found then raise exception 'Task not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  if k.status in ('completed','cancelled') then raise exception 'Task is % and assignees cannot be changed', k.status; end if;
  select coalesce(array_agg(distinct x), '{}'::uuid[]) into ids from unnest(coalesce(p_assignees,'{}'::uuid[])) x;
  for u in select user_id from task_assignees where task_id = p_task and user_id <> all(ids) loop
    delete from task_assignees where task_id = p_task and user_id = u; n_del := n_del + 1;
    perform _notify(k.workspace_id, u, 'task.unassigned', 'Anda tidak lagi ditugaskan: ' || k.title, p_task); end loop;
  for u in select x from unnest(ids) x where not exists (select 1 from task_assignees where task_id = p_task and user_id = x) loop
    insert into task_assignees (workspace_id, task_id, user_id, assigned_by) values (k.workspace_id, p_task, u, auth.uid());   -- trigger: harus anggota aktif
    n_add := n_add + 1;
    perform _notify(k.workspace_id, u, 'task.assigned', 'Tugas baru: ' || k.title, p_task); end loop;
  if k.status = 'not_started' and array_length(ids,1) is not null then
    update tasks set status = 'todo', updated_at = now() where id = p_task; end if;
  if n_add + n_del > 0 then
    perform _log(k.workspace_id, 'task.assigned', 'task', p_task, jsonb_build_object('added', n_add, 'removed', n_del)); end if; end $$;

create or replace function set_task_archived(p_task uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = public as $$
declare k tasks;
begin
  select * into k from tasks where id = p_task for update;
  if not found then raise exception 'Task not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if p_archived and k.archived_at is not null then raise exception 'Task is already archived'; end if;
  if not p_archived and k.archived_at is null then raise exception 'Task is already active'; end if;
  update tasks set archived_at = case when p_archived then now() else null end, updated_at = now() where id = p_task;
  perform _log(k.workspace_id, case when p_archived then 'task.archived' else 'task.restored' end, 'task', p_task); end $$;

-- ---------- checklist ----------
create or replace function add_checklist_item(p_task uuid, p_title text) returns uuid
language plpgsql security definer set search_path = public as $$
declare k tasks; t text := trim(coalesce(p_title,'')); new_id uuid;
begin
  select * into k from tasks where id = p_task;
  if not found then raise exception 'Task not found'; end if;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  if t = '' then raise exception 'Title is required'; end if;
  if length(t) > 300 then raise exception 'Title is too long (max 300)'; end if;
  insert into task_checklist_items (workspace_id, task_id, title, position)
    values (k.workspace_id, p_task, t, coalesce((select max(position) from task_checklist_items where task_id = p_task), 0) + 1) returning task_checklist_items.id into new_id;
  return new_id; end $$;

create or replace function rename_checklist_item(p_item uuid, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare i task_checklist_items; k tasks; t text := trim(coalesce(p_title,''));
begin
  select * into i from task_checklist_items where id = p_item;
  if not found then raise exception 'Checklist item not found'; end if;
  select * into k from tasks where id = i.task_id;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  if t = '' then raise exception 'Title is required'; end if;
  if length(t) > 300 then raise exception 'Title is too long (max 300)'; end if;
  update task_checklist_items set title = t where id = p_item; end $$;

create or replace function delete_checklist_item(p_item uuid) returns void
language plpgsql security definer set search_path = public as $$
declare i task_checklist_items; k tasks;
begin
  select * into i from task_checklist_items where id = p_item;
  if not found then raise exception 'Checklist item not found'; end if;
  select * into k from tasks where id = i.task_id;
  if not has_role(k.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  delete from task_checklist_items where id = p_item; end $$;

-- ---------- komentar ----------
-- Penerima notifikasi: assignee + pembuat tugas yang masih aktif, selain penulis komentar (_notify sudah membuang auth.uid()).
create or replace function add_comment(p_task uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare k tasks; b text := trim(coalesce(p_body,'')); cid uuid; u uuid;
begin
  select * into k from tasks where id = p_task;
  if not found or not can_view_task(p_task) then raise exception 'Task not found'; end if;
  if b = '' then raise exception 'Comment is empty'; end if;
  if length(b) > 5000 then raise exception 'Comment is too long (max 5000)'; end if;
  insert into task_comments (workspace_id, task_id, author_id, body) values (k.workspace_id, p_task, auth.uid(), b) returning id into cid;
  for u in select distinct s.uid from (select user_id as uid from task_assignees where task_id = p_task union select k.created_by) s
           where s.uid is not null and exists (select 1 from workspace_members w where w.workspace_id = k.workspace_id and w.user_id = s.uid and w.status = 'active') loop
    perform _notify(k.workspace_id, u, 'comment.added', 'Komentar baru: ' || k.title, p_task); end loop;
  perform _log(k.workspace_id, 'comment.added', 'task', p_task, jsonb_build_object('comment_id', cid));
  return cid; end $$;

create or replace function edit_comment(p_comment uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare c task_comments; b text := trim(coalesce(p_body,''));
begin
  select * into c from task_comments where id = p_comment;
  if not found or not can_view_task(c.task_id) then raise exception 'Comment not found'; end if;
  if c.author_id <> auth.uid() then raise exception 'Not allowed'; end if;   -- hanya penulis yang boleh mengedit
  if b = '' then raise exception 'Comment is empty'; end if;
  if length(b) > 5000 then raise exception 'Comment is too long (max 5000)'; end if;
  if b = c.body then return; end if;
  update task_comments set body = b, edited_at = now() where id = p_comment; end $$;

create or replace function delete_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c task_comments;
begin
  select * into c from task_comments where id = p_comment;
  if not found or not can_view_task(c.task_id) then raise exception 'Comment not found'; end if;
  if c.author_id <> auth.uid() and not has_role(c.workspace_id, array['leader','management']::member_role[]) then raise exception 'Not allowed'; end if;
  delete from task_comments where id = p_comment; end $$;

-- Komentar baru hanya lewat add_comment() agar notifikasi + activity log selalu tercatat.
drop policy if exists cm_insert on task_comments;

-- ---------- grants (fungsi baru default-nya executable oleh PUBLIC) ----------
revoke execute on function update_task(uuid,text,text,task_priority,timestamptz,uuid), set_task_assignees(uuid,uuid[]),
  set_task_archived(uuid,boolean), add_checklist_item(uuid,text), rename_checklist_item(uuid,text), delete_checklist_item(uuid),
  add_comment(uuid,text), edit_comment(uuid,text), delete_comment(uuid) from public, anon;
grant execute on function update_task(uuid,text,text,task_priority,timestamptz,uuid), set_task_assignees(uuid,uuid[]),
  set_task_archived(uuid,boolean), add_checklist_item(uuid,text), rename_checklist_item(uuid,text), delete_checklist_item(uuid),
  add_comment(uuid,text), edit_comment(uuid,text), delete_comment(uuid) to authenticated;
