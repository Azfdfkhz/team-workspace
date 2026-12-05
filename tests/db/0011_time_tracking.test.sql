-- Tes migration 0011 (pencatatan waktu / Calm Productivity) terhadap Postgres nyata. Jalankan setelah 0001..0010:
--   psql -v ON_ERROR_STOP=1 -d <db> -f tests/db/0011_time_tracking.test.sql
-- Skrip ini MENERAPKAN 0011 sendiri dan semuanya di-ROLLBACK. Butuh stub skema Supabase di Postgres biasa.
-- Catatan: semua perintah berjalan dalam satu transaksi (now() konstan), jadi sesi "lama" dibuat dengan memundurkan started_at.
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
-- jalankan query yang mengembalikan satu nilai teks sebagai pengguna tertentu
create or replace function pg_temp.val(u uuid, q text) returns text language plpgsql as $$
declare r text;
begin perform pg_temp.as_user(u);
  begin execute q into r; exception when others then r := 'ERR: ' || sqlerrm; end;
  reset role; return r; end $$;
create or replace function pg_temp.expect(label text, got text, want_like text) returns void language plpgsql as $$
begin if got is distinct from want_like and (got is null or got not like want_like) then raise exception 'FAIL [%]: got "%", expected like "%"', label, got, want_like; end if;
  raise notice 'PASS [%]', label; end $$;
grant execute on function pg_temp.try(uuid,text), pg_temp.val(uuid,text), pg_temp.id(text), pg_temp.as_user(uuid) to authenticated;

-- ---- setup ----
insert into auth.users (id,email) values (gen_random_uuid(),'l@x.id'),(gen_random_uuid(),'m@x.id'),(gen_random_uuid(),'a@x.id'),(gen_random_uuid(),'b@x.id');
insert into ids select split_part(email,'@',1), id from auth.users;
select pg_temp.as_user(pg_temp.id('l')); select create_workspace('WS'); reset role;
insert into ids select 'ws', workspace_id from workspace_members where user_id = pg_temp.id('l');
insert into workspace_members (workspace_id,user_id,role,status) select pg_temp.id('ws'), pg_temp.id(x), r::member_role, 'active' from (values ('m','management'),('a','member'),('b','member')) v(x,r);
insert into tasks (id,workspace_id,title,status,created_by) values
  ('00000000-0000-0000-0000-00000000c001', pg_temp.id('ws'), 'Modeling — Coconut Tree', 'todo', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000c002', pg_temp.id('ws'), 'Texturing — Palm Leaves', 'in_progress', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000c003', pg_temp.id('ws'), 'Tugas milik B', 'in_progress', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000c004', pg_temp.id('ws'), 'Concept — Lifeguard Hut', 'revision', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000c005', pg_temp.id('ws'), 'Brief klien', 'in_review', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000c006', pg_temp.id('ws'), 'Tanpa tahap', 'in_progress', pg_temp.id('l'));
insert into task_assignees (workspace_id, task_id, user_id, assigned_by)
  select pg_temp.id('ws'), t, pg_temp.id(u), pg_temp.id('l') from (values
    ('00000000-0000-0000-0000-00000000c001'::uuid,'a'),('00000000-0000-0000-0000-00000000c002','a'),('00000000-0000-0000-0000-00000000c003','b'),
    ('00000000-0000-0000-0000-00000000c004','a'),('00000000-0000-0000-0000-00000000c005','a'),('00000000-0000-0000-0000-00000000c006','a')) v(t,u);

\ir ../../supabase/migrations/0011_time_tracking.sql

-- ---- 1) hak mulai ----
select pg_temp.expect('bukan PIC tidak boleh mulai', pg_temp.try(pg_temp.id('b'), $q$select time_start('00000000-0000-0000-0000-00000000c001')$q$), 'Hanya PIC%');
select pg_temp.expect('Management non-PIC tidak boleh mulai', pg_temp.try(pg_temp.id('m'), $q$select time_start('00000000-0000-0000-0000-00000000c001')$q$), 'Hanya PIC%');
select pg_temp.expect('tugas Direview tidak bisa dicatat', pg_temp.try(pg_temp.id('a'), $q$select time_start('00000000-0000-0000-0000-00000000c005')$q$), '%sedang tidak dikerjakan%');
select pg_temp.expect('tanpa login ditolak', pg_temp.try(null, $q$select time_start('00000000-0000-0000-0000-00000000c001')$q$), 'Belum masuk');

-- ---- 2) mulai fokus: status otomatis jadi Dikerjakan ----
select pg_temp.expect('PIC mulai fokus (todo)', pg_temp.try(pg_temp.id('a'), $q$select time_start('00000000-0000-0000-0000-00000000c001')$q$), 'ok');
select pg_temp.expect('status todo -> in_progress', (select status::text from tasks where id='00000000-0000-0000-0000-00000000c001'), 'in_progress');
select pg_temp.expect('satu sesi berjalan', (select count(*)::text from time_sessions where user_id=pg_temp.id('a') and ended_at is null), '1');
select pg_temp.expect('tugas revisi pun bisa dimulai, status -> in_progress', pg_temp.try(pg_temp.id('a'), $q$select time_start('00000000-0000-0000-0000-00000000c004')$q$), 'ok');
select pg_temp.expect('status revision -> in_progress', (select status::text from tasks where id='00000000-0000-0000-0000-00000000c004'), 'in_progress');
select pg_temp.expect('pindah tugas menutup sesi lama: tetap satu yang berjalan', (select count(*)::text from time_sessions where user_id=pg_temp.id('a') and ended_at is null), '1');
select pg_temp.expect('sesi yang <5 detik (salah pencet) dibuang', (select count(*)::text from time_sessions where task_id='00000000-0000-0000-0000-00000000c001'), '0');

-- ---- 3) sesi nyata (mundurkan waktu mulai), istirahat, jeda ----
update time_sessions set started_at = now() - interval '90 minutes' where user_id=pg_temp.id('a') and ended_at is null;
select pg_temp.expect('istirahat dari sesi fokus', pg_temp.try(pg_temp.id('a'), $q$select time_break()$q$), 'ok');
select pg_temp.expect('fokus tertutup alasan break & ada sesi istirahat berjalan',
  (select (select count(*) from time_sessions where kind='focus' and end_reason='break' and ended_at is not null)::text || '/' || (select count(*) from time_sessions where kind='break' and ended_at is null)::text), '1/1');
select pg_temp.expect('istirahat saat istirahat ditolak', pg_temp.try(pg_temp.id('a'), $q$select time_break()$q$), 'Tidak ada sesi fokus%');
update time_sessions set started_at = now() - interval '15 minutes' where kind='break' and ended_at is null;
select pg_temp.expect('lanjut fokus menutup istirahat', pg_temp.try(pg_temp.id('a'), $q$select time_start('00000000-0000-0000-0000-00000000c004')$q$), 'ok');
select pg_temp.expect('istirahat tercatat 15 menit', (select round(extract(epoch from ended_at - started_at))::text from time_sessions where kind='break' and ended_at is not null), '900');
update time_sessions set started_at = now() - interval '30 minutes' where ended_at is null;
select pg_temp.expect('jeda', pg_temp.try(pg_temp.id('a'), $q$select time_pause()$q$), 'ok');
select pg_temp.expect('tidak ada sesi berjalan setelah jeda', (select count(*)::text from time_sessions where ended_at is null), '0');
select pg_temp.expect('jeda saat tidak ada sesi tidak error', pg_temp.try(pg_temp.id('a'), $q$select time_pause()$q$), 'ok');
select pg_temp.expect('selesai saat tidak ada sesi tidak error', pg_temp.try(pg_temp.id('a'), $q$select time_stop()$q$), 'ok');
select pg_temp.expect('alasan penutupan pause', (select end_reason from time_sessions where kind='focus' order by ended_at desc, started_at desc limit 1), 'pause');

-- ---- 4) satu sesi berjalan per pengguna (tingkat database) ----
insert into time_sessions (workspace_id, task_id, user_id, kind) values (pg_temp.id('ws'),'00000000-0000-0000-0000-00000000c002', pg_temp.id('a'), 'focus');
do $$ declare r text; begin
  begin insert into time_sessions (workspace_id, task_id, user_id, kind) values (pg_temp.id('ws'),'00000000-0000-0000-0000-00000000c004', pg_temp.id('a'), 'focus'); r := 'ok';
  exception when unique_violation then r := sqlerrm; end;
  perform pg_temp.expect('dua sesi berjalan ditolak index', r, '%time_sessions_one_open%'); end $$;

-- ---- 5) privasi (RLS) ----
select pg_temp.expect('PIC melihat sesinya sendiri', pg_temp.val(pg_temp.id('a'), $q$select count(*)::text from time_sessions$q$), '4');
select pg_temp.expect('anggota lain tidak melihat', pg_temp.val(pg_temp.id('b'), $q$select count(*)::text from time_sessions$q$), '0');
select pg_temp.expect('Management tidak melihat waktu anggota', pg_temp.val(pg_temp.id('m'), $q$select count(*)::text from time_sessions$q$), '0');
select pg_temp.expect('Leader tidak melihat waktu anggota', pg_temp.val(pg_temp.id('l'), $q$select count(*)::text from time_sessions$q$), '0');
select pg_temp.expect('insert langsung ditolak', pg_temp.try(pg_temp.id('a'), $q$insert into time_sessions (workspace_id, task_id, user_id, kind, ended_at, end_reason) values ((select workspace_id from tasks limit 1),'00000000-0000-0000-0000-00000000c002', auth.uid(), 'focus', now(), 'stop')$q$), '%');
select pg_temp.expect('tidak ada baris tambahan setelah insert langsung', (select count(*)::text from time_sessions), '4');
select pg_temp.expect('update langsung tidak mengubah apa pun', pg_temp.try(pg_temp.id('a'), $q$update time_sessions set kind='break'$q$), '%');
select pg_temp.expect('delete langsung ditolak', pg_temp.try(pg_temp.id('a'), $q$delete from time_sessions$q$), '%');
select pg_temp.expect('data utuh', (select count(*)::text from time_sessions where kind='focus'), '3');

-- ---- 6) hapus sesi ----
select pg_temp.expect('sesi berjalan tidak bisa dihapus', pg_temp.try(pg_temp.id('a'), format($q$select time_delete_session(%L)$q$, (select id from time_sessions where ended_at is null)::text)), 'Sesi tidak ditemukan%');
select pg_temp.expect('orang lain tidak bisa menghapus', pg_temp.try(pg_temp.id('b'), format($q$select time_delete_session(%L)$q$, (select id from time_sessions where ended_at is not null limit 1)::text)), 'Sesi tidak ditemukan%');
select pg_temp.expect('pemilik menghapus sesi selesai', pg_temp.try(pg_temp.id('a'), format($q$select time_delete_session(%L)$q$, (select id from time_sessions where ended_at is not null limit 1)::text)), 'ok');
select pg_temp.expect('sesi berkurang satu', (select count(*)::text from time_sessions), '3');

-- ---- 7) trigger: timer berhenti sendiri ----
select pg_temp.expect('sesi berjalan ada di tugas c002', (select count(*)::text from time_sessions where task_id='00000000-0000-0000-0000-00000000c002' and ended_at is null), '1');
update time_sessions set started_at = now() - interval '10 minutes' where ended_at is null;
update tasks set status = 'in_review' where id='00000000-0000-0000-0000-00000000c002';
select pg_temp.expect('masuk Direview -> timer berhenti (auto)', (select end_reason from time_sessions where task_id='00000000-0000-0000-0000-00000000c002'), 'auto');
insert into time_sessions (workspace_id, task_id, user_id, kind, started_at) values (pg_temp.id('ws'),'00000000-0000-0000-0000-00000000c006', pg_temp.id('a'), 'focus', now() - interval '5 minutes');
update tasks set archived_at = now() where id='00000000-0000-0000-0000-00000000c006';
select pg_temp.expect('diarsipkan -> timer berhenti (auto)', (select end_reason from time_sessions where task_id='00000000-0000-0000-0000-00000000c006'), 'auto');
select pg_temp.expect('tugas yang tidak berubah status tidak mengganggu timer', (select count(*)::text from time_sessions where ended_at is null), '0');

-- ---- 8) referensi tahap ----
insert into tasks (id,workspace_id,title,status,created_by) values
  ('00000000-0000-0000-0000-00000000d001', pg_temp.id('ws'), 'Modeling — Rock', 'completed', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000d002', pg_temp.id('ws'), 'modeling — Boat', 'completed', pg_temp.id('l')),
  ('00000000-0000-0000-0000-00000000d003', pg_temp.id('ws'), 'Modeling - Hut', 'completed', pg_temp.id('l'));
insert into time_sessions (workspace_id, task_id, user_id, kind, started_at, ended_at, end_reason)
  select pg_temp.id('ws'), t, pg_temp.id('l'), 'focus', now() - interval '1 day' - make_interval(hours => h), now() - interval '1 day', 'stop'
  from (values ('00000000-0000-0000-0000-00000000d001'::uuid, 1), ('00000000-0000-0000-0000-00000000d002', 2)) v(t,h);
select pg_temp.expect('pembanding < 3: rata-rata disembunyikan', pg_temp.val(pg_temp.id('a'), $q$select n::text || '/' || coalesce(avg_seconds::text,'null') from time_reference('00000000-0000-0000-0000-00000000c001')$q$), '2/null');
insert into time_sessions (workspace_id, task_id, user_id, kind, started_at, ended_at, end_reason)
  values (pg_temp.id('ws'), '00000000-0000-0000-0000-00000000d003', pg_temp.id('m'), 'focus', now() - interval '1 day' - interval '3 hours', now() - interval '1 day', 'stop');
select pg_temp.expect('3 pembanding (huruf besar/kecil & tanda - ikut dihitung): rata-rata 2 jam', pg_temp.val(pg_temp.id('a'), $q$select stage || '/' || n::text || '/' || avg_seconds::text from time_reference('00000000-0000-0000-0000-00000000c001')$q$), 'modeling/3/7200');
select pg_temp.expect('judul tanpa tahap: tidak ada baris', pg_temp.val(pg_temp.id('a'), $q$select count(*)::text from time_reference('00000000-0000-0000-0000-00000000c006')$q$), '0');
select pg_temp.expect('bukan PIC & bukan manajer tidak boleh membaca referensi', pg_temp.val(pg_temp.id('b'), $q$select count(*)::text from time_reference('00000000-0000-0000-0000-00000000c001')$q$), 'ERR: Task not found');

-- ---- 9) tugas dihapus -> sesi ikut terhapus ----
select pg_temp.expect('hapus tugas', pg_temp.try(pg_temp.id('l'), $q$select delete_task('00000000-0000-0000-0000-00000000d001')$q$), 'ok');
select pg_temp.expect('sesi tugas terhapus ikut hilang', (select count(*)::text from time_sessions where task_id='00000000-0000-0000-0000-00000000d001'), '0');
rollback;
