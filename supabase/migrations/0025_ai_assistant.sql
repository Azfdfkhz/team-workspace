-- Hanya menambah. Pencatat aksi AI + RPC idempotent di atas create_task.
create table if not exists ai_action_runs (
  workspace_id uuid not null references workspaces on delete cascade,
  initiated_by uuid not null references profiles,
  idempotency_key uuid not null,
  task_id uuid references tasks on delete set null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, initiated_by, idempotency_key));
alter table ai_action_runs enable row level security;
drop policy if exists ai_runs_read on ai_action_runs;
create policy ai_runs_read on ai_action_runs for select using (initiated_by = auth.uid() and workspace_id = _active_ws());
revoke all on ai_action_runs from anon, authenticated;
grant select on ai_action_runs to authenticated;

create or replace function ai_apply_task(p_key uuid, p_title text, p_description text, p_priority task_priority, p_due date, p_checklist text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); tid uuid; tz text; n int;
begin
  if ws is null or not has_perm(ws, 'create') then raise exception 'Not allowed'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 1 and 200 then raise exception 'Invalid title'; end if;
  insert into ai_action_runs (workspace_id, initiated_by, idempotency_key) values (ws, auth.uid(), p_key) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    select task_id into tid from ai_action_runs where workspace_id = ws and initiated_by = auth.uid() and idempotency_key = p_key;
    return tid;
  end if;
  select timezone into tz from workspaces where id = ws;
  tid := create_task(btrim(p_title), p_description, p_priority, (p_due + time '17:00') at time zone coalesce(tz, 'Asia/Jakarta'), null, '{}'::uuid[], p_checklist);
  update ai_action_runs set task_id = tid where workspace_id = ws and initiated_by = auth.uid() and idempotency_key = p_key;
  return tid;
end $$;
revoke execute on function ai_apply_task(uuid,text,text,task_priority,date,text[]) from public, anon;
grant execute on function ai_apply_task(uuid,text,text,task_priority,date,text[]) to authenticated;
