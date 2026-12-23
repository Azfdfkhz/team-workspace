-- Project Map + milestone dasar. Task tetap satu-satunya sumber data tugas.
create table project_milestones (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces on delete cascade,
  project_id uuid not null references projects on delete cascade, name text not null check (length(trim(name)) between 1 and 120), target_at date, unique (id, project_id));
create table milestone_tasks (task_id uuid primary key references tasks on delete cascade, milestone_id uuid not null references project_milestones on delete cascade,
  workspace_id uuid not null references workspaces on delete cascade);
create table project_map_nodes (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces on delete cascade,
  project_id uuid not null references projects on delete cascade, node_type text not null check (node_type in ('task','group','idea')),
  title text not null default '' check (length(title) <= 200), description text check (length(description) <= 5000),
  task_id uuid references tasks on delete cascade, converted_task_id uuid references tasks on delete set null, parent_id uuid,
  x int not null default 0, y int not null default 0, created_by uuid not null default auth.uid(),
  unique (id, project_id), unique (project_id, task_id), check ((node_type = 'task') = (task_id is not null)),
  foreign key (parent_id, project_id) references project_map_nodes (id, project_id) on delete set null (parent_id));
create table project_map_edges (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references workspaces on delete cascade,
  project_id uuid not null, source_id uuid not null, target_id uuid not null, edge_type text not null check (edge_type in ('related','blocks')),
  unique (source_id, target_id, edge_type), check (source_id <> target_id),
  foreign key (source_id, project_id) references project_map_nodes (id, project_id) on delete cascade,
  foreign key (target_id, project_id) references project_map_nodes (id, project_id) on delete cascade);

create function _map_scope(ws uuid, p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select is_active_member(ws) and exists (select 1 from projects where id = p and workspace_id = ws) $$;

alter table project_milestones enable row level security; alter table milestone_tasks enable row level security;
alter table project_map_nodes enable row level security; alter table project_map_edges enable row level security;
create policy ms_read on project_milestones for select using (_map_scope(workspace_id, project_id));
create policy ms_write on project_milestones for all using (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create'))
  with check (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create'));
create policy mt_read on milestone_tasks for select using (is_active_member(workspace_id) and can_view_task(task_id));
create policy mt_write on milestone_tasks for all using (has_perm(workspace_id,'create')) with check (has_perm(workspace_id,'create') and can_view_task(task_id)
  and exists (select 1 from project_milestones m join tasks t on t.project_id = m.project_id where m.id = milestone_id and t.id = task_id and m.workspace_id = milestone_tasks.workspace_id));
create policy mn_read on project_map_nodes for select using (_map_scope(workspace_id, project_id) and (task_id is null or can_view_task(task_id)));
create policy mn_write on project_map_nodes for all using (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create'))
  with check (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create')
    and (task_id is null or exists (select 1 from tasks t where t.id = task_id and t.project_id = project_map_nodes.project_id)));
create policy me_read on project_map_edges for select using (_map_scope(workspace_id, project_id));
create policy me_write on project_map_edges for all using (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create'))
  with check (_map_scope(workspace_id, project_id) and has_perm(workspace_id,'create'));
grant select, insert, update, delete on project_milestones, milestone_tasks, project_map_nodes, project_map_edges to authenticated;

create function _map_no_cycle() returns trigger language plpgsql as $$
begin
  if new.edge_type = 'blocks' and exists (with recursive r(id) as (select new.target_id union
      select e.target_id from project_map_edges e join r on e.source_id = r.id where e.edge_type = 'blocks')
    select 1 from r where id = new.source_id) then raise exception 'Dependency cycle'; end if;
  return new; end $$;
create trigger map_no_cycle before insert or update on project_map_edges for each row execute function _map_no_cycle();

create function convert_idea_to_task(p_node uuid, p_title text, p_description text, p_priority task_priority, p_due timestamptz, p_assignee uuid, p_milestone uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare n project_map_nodes; tid uuid;
begin
  select * into n from project_map_nodes where id = p_node for update;
  if not found or n.node_type <> 'idea' or not _map_scope(n.workspace_id, n.project_id) then raise exception 'Not allowed'; end if;
  if n.converted_task_id is not null then return n.converted_task_id; end if;
  if length(trim(p_title)) = 0 then raise exception 'Title required'; end if;
  if p_assignee is not null and not exists (select 1 from workspace_members where workspace_id = n.workspace_id and user_id = p_assignee and status = 'active') then raise exception 'Not allowed'; end if;
  tid := create_task(p_title, p_description, p_priority, p_due, n.project_id, array_remove(array[p_assignee], null), '{}'::text[]);
  if p_milestone is not null then
    if not exists (select 1 from project_milestones where id = p_milestone and project_id = n.project_id) then raise exception 'Not allowed'; end if;
    insert into milestone_tasks values (tid, p_milestone, n.workspace_id);
  end if;
  update project_map_nodes set converted_task_id = tid where id = p_node;
  return tid; end $$;
revoke execute on function _map_scope(uuid,uuid), convert_idea_to_task(uuid,text,text,task_priority,timestamptz,uuid,uuid) from public, anon;
grant execute on function _map_scope(uuid,uuid), convert_idea_to_task(uuid,text,text,task_priority,timestamptz,uuid,uuid) to authenticated;
