# Perbaikan hasil QA/QC (ronde 1)

1. **Hapus tugas & project; nama project unik** — `supabase/migrations/0007_delete_and_unique_project.sql`
   - Project dengan nama ganda (tanpa membedakan huruf besar/kecil & spasi ujung) yang SUDAH ADA digabung: tugasnya dipindah ke project tertua, lalu duplikatnya dihapus. Setelah itu index unik `projects_ws_name_uniq` mencegah duplikat baru.
   - RPC `create_project` (pesan jelas bila nama sudah dipakai), `delete_project(id, dengan_tugas)`, `delete_task(id)`. Hanya Leader/Management. Tercatat di activity log.
   - UI: Projects (form tambah + "Hapus project…" dengan dua pilihan: tugas tetap ada / ikut dihapus, lencana "Nama dobel"), Detail tugas ("Hapus tugas…" di panel Kelola).
   - Berkas yang sudah diunggah ke Storage/Drive TIDAK ikut dihapus.
   - Tes: `tests/db/0007_delete_and_unique_project.test.sql` (28 skenario, lulus di Postgres 16 dengan stub Supabase).
2. **Beri tugas dari Kalender** — klik tanggal (Bulan/Pekan/judul tanggal di Agenda) -> panel kanan menampilkan tugas dengan deadline di tanggal itu beserta PIC-nya (untuk hari ini: agenda hari ini). Leader/Management bisa langsung "Tambah tugas di <tanggal>" dari panel (judul, jam, prioritas, project, PIC berupa chip), tersimpan lalu kalender tetap di tanggal itu. Ada tautan "Form lengkap" ke halaman Buat tugas dengan tanggal terisi. Tombol "+" per sel dihapus.
3. **Tugas Saya** — kartu ringkasan (aktif / terlambat / perlu revisi / menunggu review), tab baru "Semua aktif", info checklist (x/y) dan prioritas tinggi pada tiap baris, keadaan kosong dengan tautan ke "Semua aktif".
4. **Detail tugas** — kartu ringkasan di atas (judul, status, project, prioritas, deadline, PIC, progres checklist, tombol ubah status), kolom utama (deskripsi, checklist, submit, review, komentar dengan avatar), panel "Kelola" di kanan (edit, ubah PIC, arsip, hapus).
5. **Buat tugas** — dua kolom: Detail + Checklist di kiri; Pengaturan (prioritas segmented, deadline, project) + daftar PIC berkartu + tombol Batal/Simpan di kanan.

Belum dijalankan: `npm install`, typecheck penuh, vitest, dan tampilan di browser (tidak ada akses jaringan). Logika `bagiTugas/ringkas` diverifikasi manual; tes unit baru ada di `tests/unit/kalender.test.ts`.
