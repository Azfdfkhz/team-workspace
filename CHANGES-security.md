# Pengetatan keamanan

Fitur dan tampilan tidak berubah, kecuali batas baru: 100 file per orang per 24 jam di Supabase Storage.

## Yang diperbaiki
- `?next=` di login dan `/auth/callback` hanya menerima alamat di aplikasi ini (sebelumnya bisa menjalankan script).
- Anggota tidak bisa lagi mengarang lampiran Google Drive / path Storage lewat API database.
- Link lampiran wajib http/https; email profil tidak bisa diubah pengguna.
- Header keamanan dasar di `next.config.mjs`.

## Wajib saat deploy (urutannya penting)
1. Isi `SUPABASE_SERVICE_ROLE_KEY` di server/hosting. Jangan pernah diberi awalan `NEXT_PUBLIC_`.
2. Deploy kode ini.
3. Jalankan `supabase/migrations/0024_security_hardening.sql`.

## Periksa data lama (opsional, di SQL Editor)
Lampiran Drive yang menunjuk ke file yang juga terdaftar di halaman Dokumen patut dicek:

    select v.id, v.file_name, v.created_by, v.created_at from attachment_versions v
    join documents d on d.provider_file_id = v.provider_file_id;

## Belum dikerjakan
Upgrade Next.js (14.2.18 -> 15.5.31), rate limit di hosting, dan perapian kode.
