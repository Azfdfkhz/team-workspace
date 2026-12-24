-- Jam fokus hanya terbaca di workspace aktif.
create policy ts_active_ws on time_sessions as restrictive for select using (workspace_id = _active_ws());

-- Kesibukan di luar project (ujian, tugas mapel lain). Terlihat oleh teman satu workspace.
create table personal_events (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  event_date date not null, kind text not null check (kind in ('ujian','tugas_mapel','lainnya')), title text not null check (length(trim(title)) between 1 and 120));
alter table personal_events enable row level security;
create policy pe_read on personal_events for select using (user_id = auth.uid() or exists (select 1 from workspace_members m where m.user_id = personal_events.user_id and m.workspace_id = _active_ws() and m.status = 'active'));
create policy pe_own on personal_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on personal_events to authenticated;
