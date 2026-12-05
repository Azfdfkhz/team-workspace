# Team Workspace (PRD v1.1.0 — dalam pengerjaan)

Next.js 14 (App Router) + Supabase. Login Google / magic link; role Leader · Management · Member ditegakkan oleh RLS + RPC.

## Setup
1. `cp .env.example .env.local` lalu isi URL & anon key Supabase.
2. Jalankan migrasi berurutan `0001` … `0011` di `supabase/migrations/` (`supabase db push` atau SQL Editor). 0003 = perbaikan grants/workspace, 0004 = Google Drive, 0005 = manajemen tugas (edit, assignee, arsip, checklist, komentar), 0006 = halaman Dokumen (daftar Google Docs/Sheets + folder file), 0007 = hapus tugas/project + nama project unik, 0011 = pencatatan waktu (Calm Productivity).
3. Supabase Auth → aktifkan provider Google; tambahkan `http://localhost:3000/auth/callback` ke Redirect URLs.
4. `npm install && npm run dev` → login → "Buat workspace" (Anda menjadi Leader) → Team → buat undangan.
5. `npm test` (unit), `npm run typecheck`. Tes database (RLS/RPC): `psql -v ON_ERROR_STOP=1 -d <db> -f tests/db/0005_task_management.test.sql` setelah migrasi diterapkan.

## Tercakup
Login/undangan · dashboard per role (metrik → daftar terfilter) · My Tasks · All Tasks (list/board, filter status/prioritas/project/assignee/overdue, cari) · buat tugas multi-assignee + checklist · detail tugas (status dengan alasan blokir, checklist, komentar) · submit (file/teks/link, versi tersimpan) · review (setujui / revisi + feedback) · riwayat submission · preview gambar & PDF (signed URL 5 menit) · projects · calendar (agenda) · dokumen (menggantikan Files, lihat bagian bawah) · notifikasi · activity · team (role, suspend, transfer kepemilikan) · navigasi mobile.

## Calm Productivity (pencatatan waktu)
Menu **Fokus** di sidebar: **Focus** (`/focus`), **Riwayat Waktu** (`/time`), **Insights** (`/insights`). Timer Jeda · Istirahat · Selesai juga ada di Dashboard dan Detail Tugas; Tugas Saya menampilkan waktu tercatat per tugas. Waktu bersifat pribadi (hanya pemilik yang bisa melihat), tanpa batas waktu dan tanpa target. Rincian: `CHANGES-calm-productivity.md`. Tes: `tests/unit/waktu.test.ts`, `tests/db/0011_time_tracking.test.sql`.

## Belum tercakup (butuh keputusan/kredensial)
Google Picker · preview DOCX/XLSX/PPTX · paginasi (daftar dibatasi 100–500 baris) · mention · E2E Playwright & tes RLS terhadap DB nyata · kalender grid bulanan.

## Halaman Dokumen (menggantikan "Files")
Menu **Dokumen** (`/documents`; alamat lama `/files` dialihkan) berisi:
- **Kartu Google Docs / Sheets** di bagian atas. Dokumen yang ada di folder Drive tim (folder akar + satu tingkat subfolder) tampil otomatis; yang belum ada ditambahkan lewat **Tambah dokumen** (tempel link, jenis dikenali otomatis).
- **Viewer Docs** (`/documents/[id]`): isi dokumen + daftar isi, dibaca lewat Docs API setiap kali dibuka. **Viewer Sheets**: tampilan Tabel dan, bila dipilih, mode **Input & Output** (PIC / Deadline / Status bisa diisi dari website, ringkasan dihitung otomatis, disimpan kembali ke Google Sheets).
- **Folder file** di bagian bawah (Dokumen, Poster & Visual, Wireframe & UI, Moodboard & Referensi, Riset; Leader/Management bisa membuat, mengganti nama, dan menghapus folder). File lama yang belum punya folder muncul di "Belum dikelompokkan".

Yang perlu disiapkan di Google Cloud: aktifkan **Google Docs API** dan **Google Sheets API** (selain Drive API). Izin OAuth yang diminta bertambah (drive.readonly, documents.readonly, spreadsheets), jadi **Leader harus menghubungkan ulang Google Drive** di Settings dan mencentang semua izin. Selama aplikasi OAuth berstatus *Testing*, hanya test user yang bisa menghubungkan; untuk produksi, scope ini butuh verifikasi Google. Dokumen harus dibagikan ke akun Drive yang terhubung (Viewer; Editor untuk Input & Output).

Catatan perilaku: mode Input & Output menulis teks apa adanya (RAW), tanggal ditulis "10 Juni 2025"; sebelum menulis, server memeriksa bahwa sel belum diubah orang lain, dan hanya sel PIC / Deadline / Status yang boleh ditulis.
