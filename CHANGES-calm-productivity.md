# Calm Productivity — pencatatan waktu kerja (migration 0011)

Mengikuti desain "Workspace — Calm Productivity" (Dashboard, Tugas Saya, Detail Tugas, Insights). Prinsip desain yang dijaga: waktu dicatat **tanpa batas dan tanpa target**, angka hanya deskriptif, tidak ada peringkat atau perbandingan antar orang.

## Yang ditambahkan
- **Database** `supabase/migrations/0011_time_tracking.sql`: tabel `time_sessions` (satu baris = satu sesi fokus/istirahat; `ended_at` kosong = sedang berjalan), fungsi `time_start / time_break / time_pause / time_stop / time_delete_session / time_reference`, trigger yang menghentikan timer saat tugas masuk Direview / Selesai / Dibatalkan / diarsipkan. Aman dijalankan ulang; rollback ada di komentar atas file.
- **Sidebar**: bagian baru **Fokus** → Focus, Riwayat Waktu, Insights (mobile: lewat menu Lainnya).
- **Dashboard**: kartu timer (tugas, jam hitung-maju, Jeda · Istirahat · Selesai) dan kartu "Fokus hari ini" + batang 5 hari. Timer menyarankan tugas milikmu: yang terakhir dijeda, atau Dikerjakan → Revisi → To do.
- **Tugas Saya**: kolom kecil "waktu tercatat" per baris.
- **Detail Tugas** (hanya PIC): kartu "Waktu tercatat" (jam, tombol, sesi terakhir) + kartu **Referensi** (rata-rata waktu fokus tugas selesai pada tahap yang sama, hanya muncul bila ≥ 3 tugas pembanding).
- **Focus** `/focus`: timer besar + daftar tugas lain untuk berpindah fokus.
- **Riwayat Waktu** `/time`: sesi per hari (Minggu ini / Bulan ini / 90 hari); sesi yang salah catat bisa dihapus.
- **Insights** `/insights`: Work Patterns (batang fokus + istirahat per hari, rata-rata fokus/hari, frekuensi sesi, total istirahat), Historical References (rata-rata per tahap), Riwayat sesi, dan **Ekspor CSV** (`/insights/export`).
- File baru: `src/lib/waktu.ts` (hitungan murni), `src/lib/waktu-data.ts` (query), `src/components/waktu/*`, `src/app/(workspace)/{focus,time,insights}`. File yang diubah: `Nav.tsx`, `Icon.tsx`, `TugasRow.tsx`, `lib/tugas.ts`, `(workspace)/page.tsx`, `my-tasks/page.tsx`, `tasks/[taskId]/page.tsx`, `more/page.tsx`.

## Aturan perilaku
- Hanya **PIC** tugas yang bisa mencatat waktu. Satu orang hanya punya **satu** timer berjalan; memulai tugas lain menghentikan yang lama.
- **Mulai fokus** otomatis memindahkan tugas dari Belum mulai / To do / Revisi ke Dikerjakan (status ikut ke Spreadsheet bila tugas tertaut).
- **Jeda** dan **Selesai** sama-sama menutup sesi; bedanya hanya di kartu: setelah Jeda, kartu menawarkan "Lanjutkan" pada tugas yang sama.
- **Istirahat** menutup fokus dan membuka sesi istirahat di tugas yang sama; "Lanjut fokus" menutup istirahat.
- Sesi < 5 detik dibuang otomatis (salah pencet). Sesi yang melewati tengah malam dihitung pada hari mulainya. Semua hari berdasarkan WIB.
- **Tahap** pekerjaan = bagian judul sebelum " — " ("Modeling — Coconut Tree" → Modeling). Judul tanpa pemisah tidak punya tahap. Aturan yang sama ada di `tahapDari()` dan `time_reference()`; ubah keduanya bersamaan.
- Waktu **pribadi**: RLS hanya mengizinkan pemilik membaca sesinya. Leader/Management tidak melihat waktu anggota. Satu-satunya data lintas orang adalah agregat `time_reference` (tanpa nama, minimal 3 tugas).
- Tidak ada pembatas durasi dan tidak ada penghentian otomatis karena lupa; sesi yang kepanjangan bisa dihapus di Riwayat Waktu.
- Waktu kerja tidak ditulis ke Aktivitas tim.

## Keputusan yang saya ambil sendiri (mudah diubah)
- Desain tidak memuat layar **Focus** dan **Riwayat Waktu**; keduanya saya susun dengan gaya yang sama.
- Tautan "Buka Time Spreadsheet" di desain Insights **belum dibuat** (belum jelas spreadsheet mana). Sementara ada tombol **Ekspor** CSV dan tautan "Lihat semua riwayat".
- Penanda "terlambat" di halaman lama (Tugas Saya, Dashboard) **tidak diubah**, padahal desain baru menghilangkannya dan mengganti kartu "Terlambat" dengan "Selesai minggu ini". Beri tahu bila ingin disamakan.
- API desktop (`/api/desktop`) belum punya endpoint waktu.

## Pengujian
- `tests/db/0011_time_tracking.test.sql`: 45 pemeriksaan (hak PIC, satu timer, istirahat/jeda, RLS & privasi, hapus sesi, trigger berhenti otomatis, referensi ≥ 3 data, cascade). Dijalankan di Postgres 16 lokal dengan stub skema Supabase setelah migrasi 0001–0010: semua lulus; 0011 juga diuji dijalankan dua kali.
- `tests/unit/waktu.test.ts`: 22 kasus (format, ringkasan harian, lintas tengah malam, rentang minggu/bulan, tahap, rata-rata, CSV termasuk penetralan rumus). Dijalankan dengan shim Vitest sederhana: lulus.
- **Belum dijalankan**: `npm install`, `npm run typecheck`, `npm test` (Vitest asli), dan tampilan di browser — tidak ada akses jaringan di lingkungan ini. Kode baru hanya diperiksa dengan typecheck `strict` berstub, tanpa temuan pada file baru.
