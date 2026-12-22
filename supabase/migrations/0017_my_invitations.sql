-- Undangan tampil di dalam aplikasi untuk email yang diundang.
create or replace function my_invitations() returns table (id uuid, workspace_name text, role_name text)
language sql stable security definer set search_path = public as $$
  select i.id, w.name::text, r.name::text from workspace_invitations i
  join workspaces w on w.id = i.workspace_id left join workspace_roles r on r.id = i.role_id
  where lower(i.email) = lower(auth.jwt()->>'email') and i.status = 'pending' and i.expires_at > now()
  order by i.created_at desc $$;

create or replace function accept_invitation_by_id(p_id uuid) returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare inv workspace_invitations; u record; rid uuid;
begin
  select id, email, raw_user_meta_data into u from auth.users where id = auth.uid();
  insert into profiles (id, email, display_name) values (u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)))
    on con  flict (id) do nothing;
  select * into inv from workspace_invitations where id = p_id for update;
  if not found or inv.status <> 'pending' or inv.expires_at < now() then raise exception 'Invalid or expired invitation'; end if;
  if lower(inv.email) <> lower(auth.jwt()->>'email') then raise exception 'Invitation was issued to a different email'; end if;
  rid := coalesce(inv.role_id, (select id from workspace_roles where workspace_id = inv.workspace_id and not is_leader order by position limit 1));
  insert into workspace_members (workspace_id, user_id, role, role_id) values (inv.workspace_id, auth.uid(), inv.role, rid)
    on conflict (workspace_id, user_id) do update set role_id = excluded.role_id, role = excluded.role, status = 'active';
  insert into user_active_workspace (user_id, workspace_id) values (auth.uid(), inv.workspace_id)
    on conflict (user_id) do update set workspace_id = excluded.workspace_id;
  update workspace_invitations set status='accepted', accepted_by=auth.uid(), accepted_at=now() where id = inv.id;
  perform _log(inv.workspace_id, 'invitation.accepted', 'invitation', inv.id); return inv.workspace_id; end $$;

revoke all on function my_invitations(), accept_invitation_by_id(uuid) from public, anon;
grant execute on function my_invitations(), accept_invitation_by_id(uuid) to authenticated;
