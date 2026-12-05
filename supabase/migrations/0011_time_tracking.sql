-- 0011 — Calm Productivity: pencatatan waktu kerja (Focus · Istirahat · Riwayat Waktu · Insights)
-- Isi   : 1) tabel time_sessions — satu baris = satu sesi fokus ATAU istirahat pada satu tugas; ended_at kosong = sedang berjalan.
--            Satu pengguna hanya boleh punya satu sesi berjalan (unique index parsial).
--         2) RLS: pengguna hanya bisa MEMBACA sesi miliknya sendiri. Leader/Management tidak melihat waktu anggota lain.
--            Tidak ada insert/update/delete langsung; semua lewat fungsi di bawah.
--         3) time_start / time_break / time_pause / time_stop / time_delete_session — hanya PIC (assignee) tugas tersebut.
--            time_start otomatis memindahkan tugas ke "Dikerjakan" bila masih Belum mulai / To do / Revisi.
--         4) time_reference — rata-rata waktu fokus per tahap pekerjaan di seluruh workspace (agregat, tanpa nama/baris individual,
--            baru dihitung bila ada ≥ 3 tugas selesai sebagai pembanding). Hanya referensi, bukan target.
--         5) Trigger: timer tugas berhenti sendiri bila tugas masuk Direview / Selesai / Dibatalkan atau diarsipkan.
-- Tahap : diambil dari judul tugas sebelum tanda " — " (contoh "Modeling — Coconut Tree" → tahap "modeling"). Tanpa migrasi data.
-- SIFAT : tidak mengubah data lama. Aman dijalankan ulang. Tidak menulis ke activity_logs (waktu kerja bukan berita untuk tim).
-- Rollback: drop trigger if exists time_stop_on_task_end on tasks;
--           drop function if exists _time_stop_on_task_end(), _time_close(uuid, text), time_start(uuid), time_break(), time_pause(),
--             time_stop(), time_delete_session(uuid), time_reference(uuid);
--           drop table if exists time_sessions;   -- seluruh riwayat waktu ikut terhapus

create table if not exists time_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  task_id uuid not null,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('focus', 'break')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text check (end_reason in ('pause', 'break', 'stop', 'switch', 'auto')),
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at),
  check ((ended_at is null) = (end_reason is null)),
  foreign key (task_id, workspace_id) references tasks (id, workspace_id) on delete cascade
);
create unique index if not exists time_sessions_one_open on time_sessions (user_id) where ended_at is null;
create index if not exists time_sessions_user_started on time_sessions (user_id, started_at desc);
create index if not exists time_sessions_task on time_sessions (task_id);

alter table time_sessions enable row level security;
drop policy if exists ts_read on time_sessions;
create policy ts_read on time_sessions for select using (user_id = auth.uid());
revoke all on time_sessions from anon, authenticated;
grant select on time_sessions to authenticated;

-- ---------- internal: tutup sesi berjalan milik satu pengguna ----------
-- Sesi yang berlangsung kurang dari 5 detik dianggap salah pencet dan dibuang agar riwayat tetap bersih.
create or replace function _time_close(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update time_sessions set ended_at = greatest(now(), started_at), end_reason = p_reason
    where user_id = p_user and ended_at is null;
  delete from time_sessions
    where user_id = p_user and end_reason = p_reason and ended_at is not null
      and ended_at - started_at < interval '5 seconds' and ended_at >= now() - interval '1 second';
end $$;
revoke execute on function _time_close(uuid, text) from public, anon, authenticated;

-- ---------- mulai / lanjut fokus ----------
create or replace function time_start(p_task uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k tasks; sid uuid;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  select * into k from tasks where id = p_task;
  if not found or not is_task_assignee(p_task) then raise exception 'Hanya PIC tugas ini yang bisa mencatat waktu'; end if;
  if k.archived_at is not null or k.status not in ('not_started', 'todo', 'in_progress', 'revision') then
    raise exception 'Tugas ini sedang tidak dikerjakan (status: %)', k.status; end if;
  if k.status <> 'in_progress' then perform change_task_status(p_task, 'in_progress'); end if;
  perform _time_close(uid, 'switch');
  insert into time_sessions (workspace_id, task_id, user_id, kind) values (k.workspace_id, p_task, uid, 'focus') returning id into sid;
  return sid;
end $$;

-- ---------- istirahat: menutup sesi fokus, membuka sesi istirahat di tugas yang sama ----------
create or replace function time_break() returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur time_sessions; sid uuid;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  select * into cur from time_sessions where user_id = uid and ended_at is null;
  if not found or cur.kind <> 'focus' then raise exception 'Tidak ada sesi fokus yang berjalan'; end if;
  perform _time_close(uid, 'break');
  insert into time_sessions (workspace_id, task_id, user_id, kind) values (cur.workspace_id, cur.task_id, uid, 'break') returning id into sid;
  return sid;
end $$;

-- ---------- jeda / selesai: menutup sesi berjalan (tidak error bila memang tidak ada) ----------
create or replace function time_pause() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  perform _time_close(auth.uid(), 'pause');
end $$;
create or replace function time_stop() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  perform _time_close(auth.uid(), 'stop');
end $$;

-- ---------- hapus satu sesi milik sendiri (mis. timer lupa dimatikan). Sesi yang masih berjalan tidak bisa dihapus. ----------
create or replace function time_delete_session(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  delete from time_sessions where id = p_id and user_id = auth.uid() and ended_at is not null;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Sesi tidak ditemukan atau masih berjalan'; end if;
end $$;

-- ---------- referensi: rata-rata waktu fokus per tugas (selesai) pada tahap yang sama ----------
-- Mengembalikan satu baris: tahap, jumlah tugas pembanding, rata-rata detik (NULL bila pembanding < 3 atau judul tak punya tahap).
create or replace function time_reference(p_task uuid) returns table (stage text, n int, avg_seconds bigint)
language plpgsql stable security definer set search_path = public as $$
declare k tasks; st text; cnt int; avg_s numeric;
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  select * into k from tasks where id = p_task;
  if not found or not can_view_task(p_task) then raise exception 'Task not found'; end if;
  if k.title !~ '\s+[—–-]\s+' then return; end if;
  st := lower(btrim(regexp_replace(k.title, '\s+[—–-]\s+.*$', '')));
  select count(*), avg(x.sec) into cnt, avg_s from (
    select t.id, sum(extract(epoch from (s.ended_at - s.started_at))) as sec
    from tasks t join time_sessions s on s.task_id = t.id and s.kind = 'focus' and s.ended_at is not null
    where t.workspace_id = k.workspace_id and t.id <> p_task and t.status = 'completed'
      and t.title ~ '\s+[—–-]\s+' and lower(btrim(regexp_replace(t.title, '\s+[—–-]\s+.*$', ''))) = st
    group by t.id having sum(extract(epoch from (s.ended_at - s.started_at))) > 0) x;
  return query select st, cnt, case when cnt >= 3 then round(avg_s)::bigint end;
end $$;

-- ---------- timer berhenti sendiri saat tugas tidak lagi "dikerjakan" ----------
create or replace function _time_stop_on_task_end() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.status in ('in_review', 'completed', 'cancelled') and new.status is distinct from old.status)
     or (new.archived_at is not null and old.archived_at is null) then
    update time_sessions set ended_at = greatest(now(), started_at), end_reason = 'auto'
      where task_id = new.id and ended_at is null;
  end if;
  return new;
end $$;
drop trigger if exists time_stop_on_task_end on tasks;
create trigger time_stop_on_task_end after update of status, archived_at on tasks
  for each row execute function _time_stop_on_task_end();

revoke execute on function time_start(uuid), time_break(), time_pause(), time_stop(), time_delete_session(uuid), time_reference(uuid) from public, anon;
grant execute on function time_start(uuid), time_break(), time_pause(), time_stop(), time_delete_session(uuid), time_reference(uuid) to authenticated;
