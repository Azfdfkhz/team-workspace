-- Import tugas dari template. Membersihkan objek AI (0025) bila pernah dijalankan.
drop function if exists ai_apply_task(uuid,text,text,task_priority,date,text[]);
drop table if exists ai_action_runs;
create table if not exists task_imports (
  workspace_id uuid not null references workspaces on delete cascade,
  user_id uuid not null references profiles,
  key uuid not null,
  primary key (workspace_id, user_id, key));
alter table task_imports enable row level security;
revoke all on task_imports from anon, authenticated;

-- Satu transaksi: semua tugas + garis peta berhasil, atau tidak sama sekali.
create or replace function import_tasks(p_key uuid, p_project uuid, p_tasks jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare ws uuid := _active_ws(); t jsonb; a text; tz text; tid uuid; nid uuid; n int; i int := 0; base int := 0; ids jsonb := '{}';
begin
  if ws is null or not has_perm(ws, 'create') then raise exception 'Not allowed'; end if;
  if p_project is not null and not exists (select 1 from projects where id = p_project and workspace_id = ws) then raise exception 'Not allowed'; end if;
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) not between 1 and 50 then raise exception 'Invalid tasks'; end if;
  insert into task_imports values (ws, auth.uid(), p_key) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return 0; end if;
  select timezone into tz from workspaces where id = ws;
  if p_project is not null then select coalesce(max(y) + 140, 0) into base from project_map_nodes where project_id = p_project; end if;
  for t in select * from jsonb_array_elements(p_tasks) loop
    if length(btrim(coalesce(t->>'title', ''))) not between 1 and 200 then raise exception 'Invalid title'; end if;
    tid := create_task(btrim(t->>'title'), nullif(t->>'description', ''), (t->>'priority')::task_priority,
      ((t->>'due')::date + time '17:00') at time zone coalesce(tz, 'Asia/Jakarta'), p_project, '{}'::uuid[],
      array(select jsonb_array_elements_text(coalesce(t->'checklist', '[]'))));
    if p_project is not null then
      insert into project_map_nodes (workspace_id, project_id, node_type, task_id, x, y)
        values (ws, p_project, 'task', tid, (t->>'level')::int * 300, base + (t->>'row')::int * 130) returning id into nid;
      ids := ids || jsonb_build_object(t->>'id', nid);
    end if;
    i := i + 1;
  end loop;
  if p_project is not null then
    for t in select * from jsonb_array_elements(p_tasks) loop
      for a in select jsonb_array_elements_text(coalesce(t->'after', '[]')) loop
        insert into project_map_edges (workspace_id, project_id, source_id, target_id, edge_type)
          values (ws, p_project, (ids->>a)::uuid, (ids->>(t->>'id'))::uuid, 'blocks') on conflict do nothing;
      end loop;
    end loop;
  end if;
  return i;
end $$;
revoke execute on function import_tasks(uuid,uuid,jsonb) from public, anon;
grant execute on function import_tasks(uuid,uuid,jsonb) to authenticated;
