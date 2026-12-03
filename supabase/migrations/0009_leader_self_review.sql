-- 0009 — Leader boleh jadi PIC, hasil Leader tidak perlu review, tetapi tetap bisa direvisi
-- 1) submit_for_review: bila yang mengirim berperan Leader, submission langsung disetujui (task_reviews 'approved' oleh dirinya sendiri)
--    dan tugas langsung 'completed'. Pengirim lain (Member/Management) tetap melalui review.
-- 2) request_own_revision: Leader membuka revisi untuk hasil yang ia kirim sendiri (completed -> revision). Setelah itu
--    Leader mengirim ulang lewat submit_for_review (kembali langsung selesai).
-- SIFAT: hanya mengganti 1 fungsi + menambah 1 fungsi. Tidak mengubah data. Aman dijalankan ulang.
-- Rollback: jalankan lagi definisi submit_for_review dari 0001_foundation.sql; drop function if exists request_own_revision(uuid,text);

create or replace function submit_for_review(p_task uuid, p_message text, p_versions uuid[]) returns uuid language plpgsql security definer set search_path = public as $$
declare k tasks; sid uuid; n int; m record; self_ok boolean;
begin
  select * into k from tasks where id = p_task for update;   -- row lock = no double submit
  if not found or not (is_task_assignee(p_task) or has_role(k.workspace_id, array['leader','management']::member_role[]))
    then raise exception 'Not allowed'; end if;
  if k.status not in ('in_progress','revision') then raise exception 'Task is % and cannot be submitted', k.status; end if;
  if coalesce(array_length(p_versions,1),0) = 0 and coalesce(trim(p_message),'') = '' then raise exception 'Submission is empty'; end if;
  if (select count(*) from attachment_versions v join task_attachments a on a.id = v.attachment_id
      where v.id = any(p_versions) and a.task_id = p_task) <> coalesce(array_length(p_versions,1),0)
    then raise exception 'Attachment versions must belong to this task'; end if;
  self_ok := has_role(k.workspace_id, array['leader']::member_role[]);          -- Leader: tanpa review
  select coalesce(max(submission_number),0)+1 into n from task_submissions where task_id = p_task;
  insert into task_submissions (workspace_id, task_id, submitted_by, submission_number, message)
    values (k.workspace_id, p_task, auth.uid(), n, p_message) returning id into sid;
  insert into submission_attachments select sid, unnest(p_versions);
  if self_ok then
    insert into task_reviews (workspace_id, task_id, submission_id, reviewer_id, decision, feedback)
      values (k.workspace_id, p_task, sid, auth.uid(), 'approved', null);
    update tasks set status = 'completed', updated_at = now() where id = p_task;
    perform _log(k.workspace_id, 'submission.created', 'task', p_task, jsonb_build_object('submission_number', n, 'auto_approved', true));
    perform _log(k.workspace_id, 'review.approved', 'task', p_task, jsonb_build_object('submission_id', sid, 'auto', true));
    return sid;
  end if;
  update tasks set status = 'in_review', updated_at = now() where id = p_task;
  for m in select user_id from workspace_members where workspace_id = k.workspace_id and status='active' and role in ('leader','management') loop
    perform _notify(k.workspace_id, m.user_id, 'submission.awaiting_review', 'Submission awaiting review: ' || k.title, p_task); end loop;
  perform _log(k.workspace_id, 'submission.created', 'task', p_task, jsonb_build_object('submission_number', n)); return sid; end $$;

create or replace function request_own_revision(p_task uuid, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare k tasks; s task_submissions; a record;
begin
  select * into k from tasks where id = p_task for update;
  if not found or not has_role(k.workspace_id, array['leader']::member_role[]) then raise exception 'Not allowed'; end if;
  if k.archived_at is not null then raise exception 'Task is archived and cannot be changed'; end if;
  if k.status <> 'completed' then raise exception 'Task is % and cannot be revised', k.status; end if;
  select * into s from task_submissions where task_id = p_task order by submission_number desc limit 1;
  if not found or s.submitted_by <> auth.uid() then raise exception 'Only your own submission can be revised this way'; end if;
  update tasks set status = 'revision', updated_at = now() where id = p_task;
  for a in select user_id from task_assignees where task_id = p_task loop
    perform _notify(k.workspace_id, a.user_id, 'submission.revision_requested', k.title, p_task); end loop;
  perform _log(k.workspace_id, 'task.revision_opened', 'task', p_task, jsonb_build_object('note', left(coalesce(p_note,''), 500))); end $$;

revoke execute on function request_own_revision(uuid,text) from public, anon;
grant execute on function request_own_revision(uuid,text) to authenticated;
