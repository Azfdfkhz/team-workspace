-- Tes migration 0007 (hapus tugas/project, nama project unik) terhadap Postgres nyata. Jalankan setelah 0001..0006:
--   psql -v ON_ERROR_STOP=1 -d <db> -f tests/db/0007_delete_and_unique_project.test.sql
-- Skrip ini MENERAPKAN 0007 sendiri (setelah menyiapkan data ganda) dan semuanya di-ROLLBACK. Butuh stub skema Supabase di Postgres biasa.
begin;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(u::text,''), true); execute 'set local role authenticated'; end $$;
create or replace function pg_temp.id(n text) returns uuid language sql as $$ select v from ids where k = n $$;
create or replace function pg_temp.try(u uuid, q text) returns text language plpgsql as $$
declare r text;
begin perform pg_temp.as_user(u);
  begin execute q; r := 'ok'; exception when others then r := sqlerrm; end;
  reset role; return r; end $$;
create or replace function pg_temp.expect(label text, got text, want_like text) returns void language plpgsql as $$
begin if got not like want_like then raise exception 'FAIL [%]: got "%", expected like "%"', label, got, want_like; end if;
  raise notice 'PASS [%]', label; end $$;
grant execute on function pg_temp.try(uuid,text), pg_temp.id(text), pg_temp.as_user(uuid) to authenticated;

-- ---- setup (sebelum 0007): ada project ganda "Alpha"/"alpha " dan satu tugas arsip di project ganda ----
insert into auth.users (id,email) values (gen_random_uuid(),'l@x.id'),(gen_random_uuid(),'m@x.id'),(gen_random_uuid(),'a@x.id');
insert into ids select split_part(email,'@',1), id from auth.users;
select pg_temp.as_user(pg_temp.id('l')); select create_workspace('WS'); reset role;
insert into ids select 'ws', workspace_id from workspace_members where user_id = pg_temp.id('l');
insert into workspace_members (workspace_id,user_id,role,status) select pg_temp.id('ws'), pg_temp.id(x), r::member_role, 'active' from (values ('m','management'),('a','member')) v(x,r);
insert into projects (id,workspace_id,name,created_at) values
  ('00000000-0000-0000-0000-0000000000a1', pg_temp.id('ws'), 'Alpha', now() - interval '2 day'),
  ('00000000-0000-0000-0000-0000000000a2', pg_temp.id('ws'), 'alpha ', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000000b1', pg_temp.id('ws'), 'Beta', now());
insert into tasks (id,workspace_id,project_id,title,created_by,archived_at) values
  ('00000000-0000-0000-0000-00000000f001', pg_temp.id('ws'), '00000000-0000-0000-0000-0000000000a2', 'T-dup', pg_temp.id('l'), null),
  ('00000000-0000-0000-0000-00000000f002', pg_temp.id('ws'), '00000000-0000-0000-0000-0000000000a2', 'T-dup-arsip', pg_temp.id('l'), now()),
  ('00000000-0000-0000-0000-00000000f003', pg_temp.id('ws'), '00000000-0000-0000-0000-0000000000b1', 'T-beta-arsip', pg_temp.id('l'), now()),
  ('00000000-0000-0000-0000-00000000f004', pg_temp.id('ws'), '00000000-0000-0000-0000-0000000000b1', 'T-beta', pg_temp.id('l'), null);
insert into task_assignees (workspace_id, task_id, user_id, assigned_by) values (pg_temp.id('ws'),'00000000-0000-0000-0000-00000000f004', pg_temp.id('a'), pg_temp.id('l'));
insert into task_checklist_items (workspace_id, task_id, title, position) values (pg_temp.id('ws'),'00000000-0000-0000-0000-00000000f004','c1',1);

\ir ../../supabase/migrations/0007_delete_and_unique_project.sql

-- ---- 1) penggabungan project ganda ----
select pg_temp.expect('project ganda tersisa 1', (select count(*)::text from projects where lower(btrim(name))='alpha'), '1');
select pg_temp.expect('yang tersisa project tertua', (select id::text from projects where lower(btrim(name))='alpha'), '%a1');
select pg_temp.expect('tugas (termasuk arsip) pindah ke project tertua', (select count(*)::text from tasks where project_id='00000000-0000-0000-0000-0000000000a1'), '2');
select pg_temp.expect('tidak ada tugas hilang', (select count(*)::text from tasks), '4');

-- ---- 2) create_project ----
select pg_temp.expect('Leader tambah project', pg_temp.try(pg_temp.id('l'), $q$select create_project('Gamma','x')$q$), 'ok');
select pg_temp.expect('nama sama persis ditolak', pg_temp.try(pg_temp.id('l'), $q$select create_project('Gamma')$q$), 'Project name already exists');
select pg_temp.expect('beda huruf besar/spasi ditolak', pg_temp.try(pg_temp.id('m'), $q$select create_project('  gAMMA ')$q$), 'Project name already exists');
select pg_temp.expect('nama kosong ditolak', pg_temp.try(pg_temp.id('l'), $q$select create_project('   ')$q$), 'Project name is required');
select pg_temp.expect('Member tidak boleh', pg_temp.try(pg_temp.id('a'), $q$select create_project('Delta')$q$), 'Not allowed');
do $$ declare r text; begin
  begin insert into projects (workspace_id,name) values (pg_temp.id('ws'),'BETA '); r := 'ok'; exception when unique_violation then r := sqlerrm; end;
  perform pg_temp.expect('insert langsung nama ganda ditolak index', r, '%projects_ws_name_uniq%'); end $$;
select pg_temp.expect('log project.created', (select count(*)::text from activity_logs where event_type='project.created'), '1');

-- ---- 3) delete_task ----
select pg_temp.expect('Member tidak boleh hapus tugas', pg_temp.try(pg_temp.id('a'), $q$select delete_task('00000000-0000-0000-0000-00000000f004')$q$), '%');
select pg_temp.expect('tugas masih ada setelah Member mencoba', (select count(*)::text from tasks where id='00000000-0000-0000-0000-00000000f004'), '1');
select pg_temp.expect('Management hapus tugas', pg_temp.try(pg_temp.id('m'), $q$select delete_task('00000000-0000-0000-0000-00000000f004')$q$), 'ok');
select pg_temp.expect('tugas & turunannya terhapus', (select (select count(*) from tasks where id='00000000-0000-0000-0000-00000000f004') || '/' || (select count(*) from task_assignees where task_id='00000000-0000-0000-0000-00000000f004') || '/' || (select count(*) from task_checklist_items where task_id='00000000-0000-0000-0000-00000000f004')), '0/0/0');
select pg_temp.expect('hapus tugas arsip', pg_temp.try(pg_temp.id('l'), $q$select delete_task('00000000-0000-0000-0000-00000000f003')$q$), 'ok');
select pg_temp.expect('hapus tugas tak ada', pg_temp.try(pg_temp.id('l'), $q$select delete_task('00000000-0000-0000-0000-00000000f004')$q$), 'Task not found');
select pg_temp.expect('log task.deleted memuat judul', (select metadata->>'title' from activity_logs where event_type='task.deleted' and resource_id='00000000-0000-0000-0000-00000000f004'), 'T-beta');

-- ---- 4) delete_project ----
select pg_temp.expect('Member tidak boleh hapus project', pg_temp.try(pg_temp.id('a'), $q$select delete_project('00000000-0000-0000-0000-0000000000a1')$q$), 'Not allowed');
select pg_temp.expect('hapus project, tugas dipertahankan (termasuk arsip)', pg_temp.try(pg_temp.id('l'), $q$select delete_project('00000000-0000-0000-0000-0000000000a1')$q$), 'ok');
select pg_temp.expect('tugas jadi tanpa project', (select count(*)::text from tasks where project_id is null and id in ('00000000-0000-0000-0000-00000000f001','00000000-0000-0000-0000-00000000f002')), '2');
select pg_temp.expect('project terhapus', (select count(*)::text from projects where id='00000000-0000-0000-0000-0000000000a1'), '0');
select pg_temp.expect('guard arsip tetap berlaku di luar fungsi', pg_temp.try(pg_temp.id('l'), $q$update tasks set title='x' where id='00000000-0000-0000-0000-00000000f002'$q$), '%');
select pg_temp.expect('judul tugas arsip tak berubah', (select title from tasks where id='00000000-0000-0000-0000-00000000f002'), 'T-dup-arsip');
insert into tasks (id,workspace_id,project_id,title,created_by) values ('00000000-0000-0000-0000-00000000f005', pg_temp.id('ws'), '00000000-0000-0000-0000-0000000000b1', 'T-beta-2', pg_temp.id('l'));
select pg_temp.expect('hapus project beserta tugasnya', pg_temp.try(pg_temp.id('m'), $q$select delete_project('00000000-0000-0000-0000-0000000000b1', true)$q$), 'ok');
select pg_temp.expect('tugas project ikut terhapus', (select count(*)::text from tasks where id in ('00000000-0000-0000-0000-00000000f003','00000000-0000-0000-0000-00000000f005')), '0');
select pg_temp.expect('log project.deleted', (select count(*)::text from activity_logs where event_type='project.deleted'), '2');
select pg_temp.expect('nama bekas project boleh dipakai lagi', pg_temp.try(pg_temp.id('l'), $q$select create_project('Alpha')$q$), 'ok');
rollback;
