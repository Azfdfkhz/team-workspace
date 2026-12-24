-- 0024 — Pengetatan keamanan.
-- URUTAN DEPLOY: (1) isi SUPABASE_SERVICE_ROLE_KEY di server, (2) deploy kode, (3) baru jalankan file ini.

/* 1) Lampiran: pengguna tidak boleh mengarang ID file Drive atau path Storage.
      Baris Google Drive kini hanya ditulis server (service role) setelah "bukti upload" diperiksa. */
drop policy if exists av_insert on attachment_versions;
create policy av_insert on attachment_versions for insert with check (
  created_by = auth.uid()
  and provider_file_id is null
  and exists (
    select 1 from task_attachments a
    where a.id = attachment_id and can_view_task(a.task_id)
      and (storage_path is null or starts_with(storage_path, a.workspace_id::text || '/' || a.task_id::text || '/'))
  )
);

/* 2) Link lampiran hanya http/https. NOT VALID = data lama tidak diperiksa, data baru wajib lolos. */
alter table attachment_versions drop constraint if exists av_external_url_http;
alter table attachment_versions add constraint av_external_url_http
  check (external_url is null or external_url ~* '^https?://') not valid;

/* 3) Profil: pengguna hanya boleh mengubah nama tampilan, bukan email. */
revoke update on profiles from anon, authenticated;
grant update (display_name, updated_at) on profiles to authenticated;

/* 4) Batas upload ke Storage: maksimal 100 file per orang per 24 jam, dan folder harus cocok dengan tugasnya.
      Ubah angka 100 di bawah bila tim butuh lebih. */
create or replace function _upload_quota_ok() returns boolean
language sql volatile security definer set search_path = public as $$
  select count(*) < 100 from storage.objects
  where bucket_id = 'task-files' and owner_id = auth.uid()::text and created_at > now() - interval '24 hours' $$;
revoke execute on function _upload_quota_ok() from public, anon;
grant execute on function _upload_quota_ok() to authenticated;

drop policy if exists task_files_insert on storage.objects;
create policy task_files_insert on storage.objects for insert with check (
  bucket_id = 'task-files'
  and exists (
    select 1 from tasks k
    where k.id::text = (storage.foldername(name))[2] and k.workspace_id::text = (storage.foldername(name))[1] and can_view_task(k.id)
  )
  and _upload_quota_ok()
);
