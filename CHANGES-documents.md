# Perubahan: Files → Dokumen (migration 0006)

Mengikuti desain `Team Workspace - UI/UX Redesign`: Dokumen, Docs Viewer, PopUp (Tambah dokumen), Sheet Tabel, Sheet Input & Output.

## Baru
- `supabase/migrations/0006_documents.sql` — tabel `documents`, `file_folders`, kolom `task_attachments.folder_id`, dan RPC (add/sync/remove dokumen, log edit sheet, kelola folder, pindah file). Hanya menambah; ada petunjuk rollback di kepala file.
- `src/app/(workspace)/documents/` — daftar, viewer `[id]`, folder `folders/[folderId]`, `actions.ts`.
- `src/components/documents/` — `AddDocumentDialog`, `SheetIO`, `SheetTable`, `DocBody`, `DocToc`, `CopyLinkButton`.
- `src/lib/documents/` (logika murni, ada tes) dan `src/lib/google/api.ts` (Docs/Sheets/Drive).
- Tes: `tests/unit/documents.test.ts`, `tests/unit/documents-google.test.ts`.

## Diubah
- Nav (sidebar + bawah) "Files" → "Dokumen"; `/files` dialihkan ke `/documents`.
- OAuth Google: scope bertambah + pengecekan izin yang dicentang (`oauth.ts`, callback, tes). **Leader perlu menghubungkan ulang Drive.**
- Pencarian ikut mencari dokumen; activity log mengenali event dokumen; teks Settings → Google Drive.
- `DriveAccess` kini menyertakan `accountEmail`.

## Keputusan yang saya ambil (bisa diubah)
- Siapa pun anggota aktif boleh menambah dokumen dan mengisi sel Input & Output; hapus dari daftar hanya penambah atau Leader/Management.
- Daftar halaman Dokumen menyinkronkan folder Drive setiap dibuka (1 token + 2 panggilan Drive); kegagalan sinkron hanya menampilkan catatan.
- Input & Output tampil 12 baris per halaman (desain menampilkan "12 dari 51").
- Info "diperbarui kapan oleh siapa" di kartu adalah cache dari Google (diperbarui saat dokumen dibuka/disinkronkan).
- Dokumen tidak mencoba menampilkan gambar di dalam Docs (diganti "[gambar]"); buka di Google Docs untuk itu.

## Belum diverifikasi
Belum dijalankan terhadap Supabase/Google sungguhan (tidak ada akses jaringan/DB saat pengerjaan): migration 0006, alur OAuth ulang, dan tampilan visual di browser perlu dicoba. Yang sudah dijalankan: tes unit logika murni, dan typecheck berkas baru.
