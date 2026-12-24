-- Ide yang dijadikan tugas berubah menjadi kotak tugas (posisi, grup, dan garis tetap).
create or replace function convert_idea_to_task(p_node uuid, p_title text, p_description text, p_priority task_priority, p_due timestamptz, p_assignee uuid, p_milestone uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare n project_map_nodes; tid uuid;
begin
  select * into n from project_map_nodes where id = p_node for update;
  if not found or not _map_scope(n.workspace_id, n.project_id) then raise exception 'Not allowed'; end if;
  if n.converted_task_id is not null then return n.converted_task_id; end if;
  if n.node_type <> 'idea' then raise exception 'Not allowed'; end if;
  if length(trim(p_title)) = 0 then raise exception 'Title required'; end if;
  if p_assignee is not null and not exists (select 1 from workspace_members where workspace_id = n.workspace_id and user_id = p_assignee and status = 'active') then raise exception 'Not allowed'; end if;
  tid := create_task(p_title, p_description, p_priority, p_due, n.project_id, array_remove(array[p_assignee], null), '{}'::text[]);
  if p_milestone is not null then
    if not exists (select 1 from project_milestones where id = p_milestone and project_id = n.project_id) then raise exception 'Not allowed'; end if;
    insert into milestone_tasks values (tid, p_milestone, n.workspace_id);
  end if;
  update project_map_nodes set node_type = 'task', task_id = tid, converted_task_id = tid where id = p_node;
  return tid; end $$;

-- Rapikan ide yang sudah terlanjur dikonversi: satu kotak saja, di posisi idenya.
delete from project_map_nodes t using project_map_nodes i
  where i.node_type = 'idea' and i.converted_task_id is not null and t.project_id = i.project_id and t.task_id = i.converted_task_id;
update project_map_nodes set node_type = 'task', task_id = converted_task_id where node_type = 'idea' and converted_task_id is not null;
