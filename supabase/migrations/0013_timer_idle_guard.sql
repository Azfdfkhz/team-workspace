-- 0013 — Timer Focus: cegah timer lupa dijeda (idle / terlalu lama)
-- Aturan (dihitung di database, jadi berlaku untuk web DAN aplikasi desktop):
--  1) Heartbeat: tab/aplikasi yang terbuka memanggil time_heartbeat() tiap ~1 menit. Bila tidak ada sinyal > 30 menit
--     (tab ditutup, laptop tidur, aplikasi mati), sesi ditutup di WAKTU SINYAL TERAKHIR (bukan sekarang) -> end_reason 'auto', auto_reason 'idle'.
--  2) Konfirmasi: heartbeat dengan p_active = true berarti pengguna benar-benar aktif (mouse/keyboard < 5 menit) dan menyegarkan
--     confirmed_at. Bila > 4 jam tanpa konfirmasi, sesi ditutup di confirmed_at + 4 jam -> auto_reason 'limit'.
--  3) time_pause_at(p_at): "Jeda sejak jam ..." — menutup sesi berjalan pada waktu yang lebih lampau (dijepit antara mulai sesi dan sekarang).
--  4) Penutupan dilakukan "malas" (lazy): setiap kali timer dibaca / dimulai / dijeda / di-heartbeat, sesi basi dibersihkan dulu.
--     Untuk pembersihan berkala tanpa menunggu pengguna kembali, jadwalkan time_sweep_all() dengan pg_cron (opsional, lihat bawah).
-- SIFAT : menambah 3 kolom ber-default + fungsi baru; mengganti _time_close() (menambah satu baris sweep). Tidak menghapus data. Aman dijalankan ulang.
-- Rollback: drop function if exists time_heartbeat(boolean), time_pause_at(timestamptz), time_sweep(), time_sweep_all(), _time_sweep(uuid);
--           lalu jalankan lagi definisi _time_close() dari 0011; alter table time_sessions drop column last_seen_at, drop column confirmed_at, drop column auto_reason;

alter table time_sessions add column if not exists last_seen_at timestamptz not null default now();
alter table time_sessions add column if not exists confirmed_at timestamptz not null default now();
alter table time_sessions add column if not exists auto_reason text check (auto_reason in ('idle', 'limit'));

-- ---------- internal: tutup sesi basi milik satu pengguna ----------
create or replace function _time_sweep(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare s time_sessions; idle boolean; lim boolean; e timestamptz; r text;
begin
  select * into s from time_sessions where user_id = p_user and ended_at is null;
  if not found then return false; end if;
  idle := now() > s.last_seen_at + interval '30 minutes';
  lim  := now() > s.confirmed_at + interval '4 hours';
  if not idle and not lim then return false; end if;
  if idle and (not lim or s.last_seen_at <= s.confirmed_at + interval '4 hours') then
    e := s.last_seen_at; r := 'idle';
  else
    e := s.confirmed_at + interval '4 hours'; r := 'limit';
  end if;
  update time_sessions set ended_at = greatest(e, started_at), end_reason = 'auto', auto_reason = r where id = s.id;
  return true;
end $$;
revoke execute on function _time_sweep(uuid) from public, anon, authenticated;

-- _time_close (0011) + sweep lebih dulu, supaya sesi basi dipotong di waktu yang benar sebelum ditutup/diganti
create or replace function _time_close(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _time_sweep(p_user);
  update time_sessions set ended_at = greatest(now(), started_at), end_reason = p_reason
    where user_id = p_user and ended_at is null;
  delete from time_sessions
    where user_id = p_user and end_reason = p_reason and ended_at is not null
      and ended_at - started_at < interval '5 seconds' and ended_at >= now() - interval '1 second';
end $$;

-- ---------- untuk pengguna ----------
create or replace function time_sweep() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Belum masuk'; end if;
  return _time_sweep(auth.uid());
end $$;

-- Sinyal "masih hidup". p_active = true bila pengguna benar-benar aktif. Mengembalikan true bila masih ada sesi berjalan.
create or replace function time_heartbeat(p_active boolean default false) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  perform _time_sweep(uid);
  update time_sessions set last_seen_at = now(), confirmed_at = case when coalesce(p_active, false) then now() else confirmed_at end
    where user_id = uid and ended_at is null;
  return found;
end $$;

-- "Jeda sejak jam ...": tutup sesi berjalan pada waktu p_at (mis. terakhir terlihat aktif).
create or replace function time_pause_at(p_at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Belum masuk'; end if;
  perform _time_sweep(uid);
  update time_sessions set ended_at = least(greatest(coalesce(p_at, now()), started_at), now()), end_reason = 'pause'
    where user_id = uid and ended_at is null;
end $$;

-- ---------- untuk penjadwal (pg_cron), bukan untuk pengguna ----------
create or replace function time_sweep_all() returns int
language plpgsql security definer set search_path = public as $$
declare u uuid; n int := 0;
begin
  for u in select user_id from time_sessions where ended_at is null loop
    if _time_sweep(u) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke execute on function time_sweep_all() from public, anon, authenticated;

revoke execute on function time_sweep(), time_heartbeat(boolean), time_pause_at(timestamptz) from public, anon;
grant execute on function time_sweep(), time_heartbeat(boolean), time_pause_at(timestamptz) to authenticated;

-- Opsional (Supabase: aktifkan ekstensi pg_cron lebih dulu), tiap 10 menit:
--   select cron.schedule('time-sweep', '*/10 * * * *', $$ select time_sweep_all() $$);
