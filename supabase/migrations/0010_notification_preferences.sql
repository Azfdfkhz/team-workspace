-- 0010 — Preferensi notifikasi per pengguna (halaman Pengaturan > Notifikasi)
-- 1) Tabel notification_preferences: satu baris per pengguna, kolom prefs (jsonb) hanya menyimpan pilihan yang pernah diubah.
--    Kunci yang tidak ada = pakai nilai bawaan di aplikasi (lib/notif-prefs.ts).
-- 2) set_notification_pref(key, value): mengubah satu pilihan; kunci dibatasi ke daftar yang dikenal.
-- 3) _notify() sekarang melewati notifikasi yang dimatikan penerimanya (hanya untuk event yang punya pilihan; event lain tetap dikirim).
-- SIFAT: tidak mengubah data lama. Aman dijalankan ulang.
-- Rollback: drop function if exists set_notification_pref(text,boolean); drop table if exists notification_preferences;
--           lalu jalankan lagi definisi _notify dari 0001_foundation.sql.

create table if not exists notification_preferences (
  user_id uuid primary key references profiles(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb check (jsonb_typeof(prefs) = 'object'),
  updated_at timestamptz not null default now()
);
alter table notification_preferences enable row level security;
drop policy if exists np_read on notification_preferences;
create policy np_read on notification_preferences for select using (user_id = auth.uid());
revoke all on notification_preferences from anon, authenticated;
grant select on notification_preferences to authenticated;

create or replace function set_notification_pref(p_key text, p_value boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_key not in ('tugas_baru','deadline_dekat','revisi_keputusan','submission_baru','tugas_terlambat','gdd_diperbarui','asset_diubah')
    then raise exception 'Pilihan notifikasi tidak dikenal'; end if;
  if p_value is null then raise exception 'Nilai wajib true atau false'; end if;
  insert into notification_preferences (user_id, prefs) values (auth.uid(), jsonb_build_object(p_key, p_value))
  on conflict (user_id) do update set prefs = notification_preferences.prefs || jsonb_build_object(p_key, p_value), updated_at = now();
end $$;
revoke execute on function set_notification_pref(text, boolean) from public, anon;
grant execute on function set_notification_pref(text, boolean) to authenticated;

create or replace function _notify(ws uuid, rcpt uuid, ev text, ttl text, rid uuid) returns void
language sql security definer set search_path = public as $$
  insert into notifications (workspace_id, recipient_id, event_type, title, resource_type, resource_id)
  select ws, rcpt, ev, ttl, 'task', rid
  where rcpt is distinct from auth.uid()
    and coalesce((select (p.prefs ->> case ev
                  when 'task.assigned' then 'tugas_baru'
                  when 'submission.awaiting_review' then 'submission_baru'
                  when 'submission.approved' then 'revisi_keputusan'
                  when 'submission.revision_requested' then 'revisi_keputusan' end)::boolean
                  from notification_preferences p where p.user_id = rcpt), true) $$;
