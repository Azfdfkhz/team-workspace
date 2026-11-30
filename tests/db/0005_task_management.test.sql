-- Tes perilaku migration 0005 terhadap Postgres nyata (RLS + RPC). Jalankan setelah 0001..0005:
--   psql -v ON_ERROR_STOP=1 -d <db> -f tests/db/0005_task_management.test.sql
-- Butuh stub skema Supabase (auth.uid(), storage) bila dijalankan di Postgres biasa. Semua data dibuat di transaksi dan di-ROLLBACK.
begin;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(u::text,''), true); execute 'set local role authenticated'; end $$;
create or replace function pg_temp.id(n text) returns uuid language sql as $$ select v from ids where k = n $$;
-- helper: jalankan sql sebagai user dan kembalikan pesan error (atau 'ok')
create or replace function pg_temp.try(u uuid, q text) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.as_user(u);
  begin execute q; r := 'ok'; exception when others then r := sqlerrm; end;
  reset role; return r; end $$;
create or replace function pg_temp.expect(label text, got text, want_like text) returns void language plpgsql as $$
begin
  if got not like want_like then raise exception 'FAIL [%]: got "%", expected like "%"', label, got, want_like; end if;
  raise notice 'PASS [%]', label; end $$;
grant execute on function pg_temp.try(uuid,text), pg_temp.id(text) to authenticated;

-- ---- setup ----
insert into auth.users (id,email) values (gen_random_uuid(),'l@x.id'),(gen_random_uuid(),'m@x.id'),(gen_random_uuid(),'a@x.id'),(gen_random_uuid(),'b@x.id'),(gen_random_uuid(),'o@x.id');
insert into ids select split_part(email,'@',1), id from auth.users;
select pg_temp.as_user(pg_temp.id('l')); select create_workspace('WS') ; reset role;
insert into ids select 'ws', workspace_id from workspace_members where user_id = pg_temp.id('l');
insert into workspace_members (workspace_id,user_id,role,status) select pg_temp.id('ws'), pg_temp.id(x), r::member_role, 'active' from (values ('m','management'),('a','member'),('b','member')) v(x,r);
insert into projects (workspace_id,name) values (pg_temp.id('ws'),'P1');
select pg_temp.as_user(pg_temp.id('m'));
insert into ids select 't', create_task('Judul awal','desc','medium',null,null,array[pg_temp.id('a')],array['c1']);
reset role;

-- ---- edit tugas ----
select pg_temp.expect('member tidak boleh update_task', pg_temp.try(pg_temp.id('a'), format($q$select update_task(%L,'X',null,'high',null,null)$q$, pg_temp.id('t'))), 'Not allowed%');
select pg_temp.expect('outsider tidak boleh update_task', pg_temp.try(pg_temp.id('o'), format($q$select update_task(%L,'X',null,'high',null,null)$q$, pg_temp.id('t'))), 'Not allowed%');
select pg_temp.expect('judul kosong ditolak', pg_temp.try(pg_temp.id('m'), format($q$select update_task(%L,'  ',null,'high',null,null)$q$, pg_temp.id('t'))), 'Title is required%');
select pg_temp.expect('manager update_task ok', pg_temp.try(pg_temp.id('m'), format($q$select update_task(%L,'Judul baru','desc baru','high',now()+interval '2 day',%L)$q$, pg_temp.id('t'), (select id from projects limit 1))), 'ok');
select pg_temp.expect('project beda workspace ditolak', pg_temp.try(pg_temp.id('m'), format($q$select update_task(%L,'Judul baru','desc baru','high',null,gen_random_uuid())$q$, pg_temp.id('t'))), '%violates foreign key%');
do $$ begin
  if (select count(*) from activity_logs where event_type='task.updated' and resource_id=pg_temp.id('t')) <> 1 then raise exception 'FAIL log task.updated'; end if;
  if (select count(*) from notifications where recipient_id=pg_temp.id('a') and event_type='task.updated') <> 1 then raise exception 'FAIL notif task.updated ke assignee'; end if;
  if exists (select 1 from notifications where recipient_id=pg_temp.id('m') and event_type='task.updated') then raise exception 'FAIL pelaku tidak boleh dinotifikasi'; end if;
  raise notice 'PASS [log + notifikasi update_task]'; end $$;
select pg_temp.try(pg_temp.id('m'), format($q$select update_task(%L,'Judul baru','desc baru','high',(select due_at from tasks where id=%L),(select project_id from tasks where id=%L))$q$, pg_temp.id('t'), pg_temp.id('t'), pg_temp.id('t')));
do $$ begin
  if (select count(*) from activity_logs where event_type='task.updated' and resource_id=pg_temp.id('t')) <> 1 then raise exception 'FAIL update tanpa perubahan tidak boleh membuat log baru'; end if;
  raise notice 'PASS [update tanpa perubahan tidak menggandakan log]'; end $$;

-- ---- assignee ----
select pg_temp.expect('member tidak boleh set assignee', pg_temp.try(pg_temp.id('a'), format($q$select set_task_assignees(%L, array[%L::uuid])$q$, pg_temp.id('t'), pg_temp.id('a'))), 'Not allowed%');
select pg_temp.expect('assignee non-anggota ditolak', pg_temp.try(pg_temp.id('m'), format($q$select set_task_assignees(%L, array[%L::uuid])$q$, pg_temp.id('t'), pg_temp.id('o'))), 'Assignee must be%');
select pg_temp.expect('tambah B', pg_temp.try(pg_temp.id('m'), format($q$select set_task_assignees(%L, array[%L::uuid,%L::uuid])$q$, pg_temp.id('t'), pg_temp.id('a'), pg_temp.id('b'))), 'ok');
select pg_temp.expect('lepas A', pg_temp.try(pg_temp.id('m'), format($q$select set_task_assignees(%L, array[%L::uuid])$q$, pg_temp.id('t'), pg_temp.id('b'))), 'ok');
do $$ begin
  if not exists (select 1 from notifications where recipient_id=pg_temp.id('b') and event_type='task.assigned') then raise exception 'FAIL notif assigned B'; end if;
  if not exists (select 1 from notifications where recipient_id=pg_temp.id('a') and event_type='task.unassigned') then raise exception 'FAIL notif unassigned A'; end if;
  if (select count(*) from task_assignees where task_id=pg_temp.id('t')) <> 1 then raise exception 'FAIL jumlah assignee'; end if;
  raise notice 'PASS [notifikasi assign/unassign + relasi]'; end $$;
select pg_temp.expect('A (bukan assignee lagi) tidak bisa komentar', pg_temp.try(pg_temp.id('a'), format($q$select add_comment(%L,'halo')$q$, pg_temp.id('t'))), 'Task not found%');

-- ---- checklist ----
select pg_temp.expect('member tidak boleh tambah checklist', pg_temp.try(pg_temp.id('b'), format($q$select add_checklist_item(%L,'x')$q$, pg_temp.id('t'))), 'Not allowed%');
select pg_temp.expect('manager tambah checklist', pg_temp.try(pg_temp.id('m'), format($q$select add_checklist_item(%L,'c2')$q$, pg_temp.id('t'))), 'ok');
select pg_temp.expect('rename kosong ditolak', pg_temp.try(pg_temp.id('m'), format($q$select rename_checklist_item(%L,' ')$q$, (select id from task_checklist_items where title='c2'))), 'Title is required%');
select pg_temp.expect('manager rename checklist', pg_temp.try(pg_temp.id('m'), format($q$select rename_checklist_item(%L,'c2 baru')$q$, (select id from task_checklist_items where title='c2'))), 'ok');
select pg_temp.expect('member tidak boleh hapus checklist', pg_temp.try(pg_temp.id('b'), format($q$select delete_checklist_item(%L)$q$, (select id from task_checklist_items where title='c2 baru'))), 'Not allowed%');
select pg_temp.expect('manager hapus checklist', pg_temp.try(pg_temp.id('m'), format($q$select delete_checklist_item(%L)$q$, (select id from task_checklist_items where title='c2 baru'))), 'ok');
select pg_temp.expect('assignee tetap bisa centang (done)', pg_temp.try(pg_temp.id('b'), format($q$update task_checklist_items set done=true where id=%L$q$, (select id from task_checklist_items where title='c1'))), 'ok');
do $$ begin if (select count(*) from task_checklist_items where task_id=pg_temp.id('t')) <> 1 then raise exception 'FAIL jumlah checklist'; end if; raise notice 'PASS [checklist tersimpan]'; end $$;

-- ---- komentar ----
select pg_temp.expect('insert langsung ke task_comments diblokir', pg_temp.try(pg_temp.id('b'), format($q$insert into task_comments (workspace_id,task_id,author_id,body) values (%L,%L,%L,'bypass')$q$, pg_temp.id('ws'), pg_temp.id('t'), pg_temp.id('b'))), '%row-level security%');
select pg_temp.expect('komentar kosong ditolak', pg_temp.try(pg_temp.id('b'), format($q$select add_comment(%L,'  ')$q$, pg_temp.id('t'))), 'Comment is empty%');
select pg_temp.expect('B komentar', pg_temp.try(pg_temp.id('b'), format($q$select add_comment(%L,'komentar B')$q$, pg_temp.id('t'))), 'ok');
do $$ begin
  if not exists (select 1 from notifications where recipient_id=pg_temp.id('m') and event_type='comment.added') then raise exception 'FAIL pembuat tugas harus dinotifikasi'; end if;
  if exists (select 1 from notifications where recipient_id=pg_temp.id('b') and event_type='comment.added') then raise exception 'FAIL penulis tidak boleh dinotifikasi'; end if;
  if exists (select 1 from notifications where recipient_id=pg_temp.id('a') and event_type='comment.added') then raise exception 'FAIL non-assignee tidak boleh dinotifikasi'; end if;
  raise notice 'PASS [penerima notifikasi komentar benar]'; end $$;
select pg_temp.expect('manager tidak boleh mengedit komentar orang lain', pg_temp.try(pg_temp.id('m'), format($q$select edit_comment(%L,'diubah')$q$, (select id from task_comments limit 1))), 'Not allowed%');
select pg_temp.expect('penulis edit komentar', pg_temp.try(pg_temp.id('b'), format($q$select edit_comment(%L,'komentar B (edit)')$q$, (select id from task_comments limit 1))), 'ok');
do $$ begin if (select edited_at from task_comments limit 1) is null then raise exception 'FAIL edited_at'; end if; raise notice 'PASS [edited_at terisi]'; end $$;
select pg_temp.expect('member lain tidak bisa hapus', pg_temp.try(pg_temp.id('a'), format($q$select delete_comment(%L)$q$, (select id from task_comments limit 1))), 'Comment not found%');
select pg_temp.expect('manager boleh moderasi (hapus)', pg_temp.try(pg_temp.id('m'), format($q$select delete_comment(%L)$q$, (select id from task_comments limit 1))), 'ok');

-- ---- arsip ----
select pg_temp.expect('member tidak boleh arsipkan', pg_temp.try(pg_temp.id('b'), format($q$select set_task_archived(%L,true)$q$, pg_temp.id('t'))), 'Not allowed%');
select pg_temp.expect('manager arsipkan', pg_temp.try(pg_temp.id('m'), format($q$select set_task_archived(%L,true)$q$, pg_temp.id('t'))), 'ok');
select pg_temp.expect('arsip dua kali ditolak', pg_temp.try(pg_temp.id('m'), format($q$select set_task_archived(%L,true)$q$, pg_temp.id('t'))), 'Task is already archived%');
select pg_temp.expect('edit tugas arsip ditolak', pg_temp.try(pg_temp.id('m'), format($q$select update_task(%L,'Z',null,'low',null,null)$q$, pg_temp.id('t'))), 'Task is archived%');
select pg_temp.expect('ubah status tugas arsip ditolak (trigger DB)', pg_temp.try(pg_temp.id('b'), format($q$select change_task_status(%L,'in_progress')$q$, pg_temp.id('t'))), 'Task is archived%');
select pg_temp.expect('checklist tugas arsip ditolak', pg_temp.try(pg_temp.id('m'), format($q$select add_checklist_item(%L,'x')$q$, pg_temp.id('t'))), 'Task is archived%');
select pg_temp.expect('restore', pg_temp.try(pg_temp.id('m'), format($q$select set_task_archived(%L,false)$q$, pg_temp.id('t'))), 'ok');
select pg_temp.expect('restore dua kali ditolak', pg_temp.try(pg_temp.id('m'), format($q$select set_task_archived(%L,false)$q$, pg_temp.id('t'))), 'Task is already active%');
select pg_temp.expect('setelah restore status bisa berubah', pg_temp.try(pg_temp.id('b'), format($q$select change_task_status(%L,'in_progress')$q$, pg_temp.id('t'))), 'ok');
do $$ begin
  if (select count(*) from activity_logs where resource_id=pg_temp.id('t') and event_type in ('task.archived','task.restored')) <> 2 then raise exception 'FAIL log arsip/restore'; end if;
  raise notice 'PASS [log arsip/restore]'; end $$;
select pg_temp.expect('anon tidak boleh memanggil RPC', (select case when has_function_privilege('anon','update_task(uuid,text,text,task_priority,timestamptz,uuid)','execute') then 'bocor' else 'ok' end), 'ok');
rollback;
