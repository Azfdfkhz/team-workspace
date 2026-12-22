-- 0016 — Fokus, Riwayat Waktu & Insights (desain Phase 05)
-- Isi   : 1) time_sessions: kolom source ('timer' | 'manual'), note (catatan sesi, ≤ 2000 huruf), planned_seconds (lama blok hitung-mundur).
--         2) time_set_plan(detik)        — menyimpan lama blok pada sesi yang sedang berjalan (25 / 5 / 15 menit, atau sisa setelah jeda).
--         3) time_set_note(id, catatan)  — catatan pada sesi milik sendiri (timer maupun manual).
--         4) time_break_on(task, detik)  — mulai istirahat pada satu tugas, juga dari keadaan diam (time_break 0011 hanya dari sesi fokus).
--         5) time_add_manual / time_update_manual — catatan waktu manual (sesi fokus dengan source = 'manual'). Hanya PIC tugas.
--            Hapus tetap lewat time_delete_session (0011).
-- SIFAT : menambah kolom ber-default + fungsi baru. Tidak mengubah fungsi lama, tidak menghapus data. Aman dijalankan ulang.
--         WAJIB dijalankan SEBELUM kode web baru dipasang: query riwayat sekarang membaca kolom baru.
-- Rollback: drop function if exists time_set_plan(int), time_set_note(uuid, text), time_break_on(uuid, int),
--             time_add_manual(uuid, timestamptz, timestamptz, text), time_update_manual(uuid, uuid, timestamptz, timestamptz, text);
--           alter table time_sessions drop column planned_seconds, drop column note, drop column source;   -- catatan & entri manual ikut terhapus

alter table time_sessions add column if not exists source text not null default 'timer' check (source in ('timer', 'manual'));
alter table time_sessions add column if not exists note text check (note is null or length(note) <= 2000);
alter table time_sessions add column if not exists planned_seconds int check (planned_seconds is null or planned_seconds between 60 and 14400);

-- ---------- lama blok pada sesi berjalan ----------
create or replace function time_set_plan(p_seconds int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  update time_sessions
     set planned_seconds = case when p_seconds is null then null else greatest(60, least(14400, p_seconds)) end
   where user_id = auth.uid() and ended_at is null;
end $$;

-- ---------- catatan sesi ----------
create or replace function time_set_note(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare t text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  if t is not null and length(t) > 2000 then raise exception 'Catatan maksimal 2000 huruf'; end if;
  update time_sessions set note = t where id = p_id and user_id = auth.uid();
  if not found then raise exception 'Sesi tidak ditemukan'; end if;
end $$;

-- ---------- istirahat pada satu tugas (menutup sesi apa pun yang sedang berjalan) ----------
create or replace function time_break_on(p_task uuid, p_seconds int default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k tasks; sid uuid;
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  select * into k from tasks where id = p_task;
  if not found or not is_task_assignee(p_task) then raise exception 'Hanya PIC tugas ini yang bisa mencatat waktu'; end if;
  if k.archived_at is not null then raise exception 'Tugas ini sudah diarsipkan'; end if;
  perform _time_close(uid, 'break');
  insert into time_sessions (workspace_id, task_id, user_id, kind, planned_seconds)
    values (k.workspace_id, p_task, uid, 'break', case when p_seconds is null then null else greatest(60, least(14400, p_seconds)) end)
    returning id into sid;
  return sid;
end $$;

-- ---------- catatan waktu manual ----------
create or replace function _time_manual_check(p_task uuid, p_start timestamptz, p_end timestamptz) returns tasks
language plpgsql security definer set search_path = public as $$
declare k tasks;
begin
  if p_start is null or p_end is null then raise exception 'Waktu mulai dan selesai wajib diisi'; end if;
  select * into k from tasks where id = p_task;
  if not found or not is_task_assignee(p_task) then raise exception 'Hanya PIC tugas ini yang bisa mencatat waktu'; end if;
  if k.archived_at is not null then raise exception 'Tugas ini sudah diarsipkan'; end if;
  if p_end - p_start < interval '1 minute' then raise exception 'Durasi minimal 1 menit dan waktu selesai harus setelah waktu mulai'; end if;
  if p_end - p_start > interval '12 hours' then raise exception 'Durasi satu catatan maksimal 12 jam'; end if;
  if p_end > now() + interval '1 minute' then raise exception 'Waktu selesai tidak boleh di masa depan'; end if;
  if p_start < now() - interval '90 days' then raise exception 'Catatan manual hanya untuk 90 hari terakhir'; end if;
  return k;
end $$;
revoke execute on function _time_manual_check(uuid, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function time_add_manual(p_task uuid, p_start timestamptz, p_end timestamptz, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k tasks; sid uuid; t text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if t is not null and length(t) > 2000 then raise exception 'Catatan maksimal 2000 huruf'; end if;
  k := _time_manual_check(p_task, p_start, p_end);
  insert into time_sessions (workspace_id, task_id, user_id, kind, started_at, ended_at, end_reason, source, note)
    values (k.workspace_id, p_task, uid, 'focus', p_start, p_end, 'stop', 'manual', t) returning id into sid;
  return sid;
end $$;

create or replace function time_update_manual(p_id uuid, p_task uuid, p_start timestamptz, p_end timestamptz, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k tasks; t text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  if t is not null and length(t) > 2000 then raise exception 'Catatan maksimal 2000 huruf'; end if;
  perform 1 from time_sessions where id = p_id and user_id = uid and source = 'manual';
  if not found then raise exception 'Hanya catatan manual milikmu yang bisa diubah'; end if;
  k := _time_manual_check(p_task, p_start, p_end);
  update time_sessions set task_id = p_task, workspace_id = k.workspace_id, started_at = p_start, ended_at = p_end, note = t
   where id = p_id and user_id = uid;
end $$;

revoke execute on function time_set_plan(int), time_set_note(uuid, text), time_break_on(uuid, int),
  time_add_manual(uuid, timestamptz, timestamptz, text), time_update_manual(uuid, uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function time_set_plan(int), time_set_note(uuid, text), time_break_on(uuid, int),
  time_add_manual(uuid, timestamptz, timestamptz, text), time_update_manual(uuid, uuid, timestamptz, timestamptz, text) to authenticated;
