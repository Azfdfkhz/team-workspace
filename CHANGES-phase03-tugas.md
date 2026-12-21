# Phase 03 · Manajemen tugas (Tugas Saya, Semua Tugas, Detail Tugas)

Hanya tampilan + pengelompokan data di sisi tampilan. Tidak ada perubahan skema, RLS, server action, atau API desktop.
**Sidebar (`Nav.tsx`) tidak diubah.**

## Perbaikan font (dari error "Can't resolve @fontsource-variable/…")
Font sekarang di-host langsung di `public/fonts/` (subset Latin, + lisensi) dan didaftarkan lewat `@font-face` di `globals.css`.
Tidak perlu paket npm tambahan. `/fonts/` dikecualikan dari middleware login (kalau tidak, font dialihkan ke /login).

## Tugas Saya (`/my-tasks`)
- Eyebrow tanggal, judul serif, kalimat pengantar otomatis ("Dua belas tugas aktif. Satu butuh revisi, empat jatuh tempo hari ini.").
- Tab **status** (Semua · To do · Dikerjakan · Direview · Revisi · Selesai) dengan jumlah. `?status=…`; tautan lama `?tab=selesai` tetap jalan, tab waktu lama jatuh ke Semua.
- Satu halaman dikelompokkan menurut waktu: Perlu revisi · Hari ini (termasuk yang terlambat) · Minggu ini · Nanti.
- Panel kanan: **Beban pekan ini** (grafik batang tenggat Sen–Min + saran memindahkan tugas bila ada hari padat dan hari longgar) dan **Per project** (jumlah + progres selesai).
- Baris tugas baru (`BarisTugas`): kotak centang · judul · project · checklist · PIC · tanggal · status.
  Tombol aksi cepat di baris (Mulai/Submit) tidak ada di desain, jadi dipindah ke halaman detail.

## Semua Tugas (`/tasks`)
- Eyebrow "Workspace · N anggota", judul serif, kalimat ringkas, toggle Papan/Daftar, tombol Buat tugas.
- Chip: Semua · Menunggu review · Terlambat · **Minggu ini** (baru) · **Tanpa PIC** (baru). "Prioritas tinggi" tetap bisa lewat Filter lanjutan.
  Jumlah di chip dihapus (dua query hitung ikut dihapus, halaman lebih ringan).
- Tab project dengan garis bawah; papan 5 kolom bergaris status, kartu tanpa kotak, "Lihat N lainnya" (maks. 4 kartu per kolom).
- "Tanpa PIC" disaring setelah data dibaca (batas 200 tugas berlaku).

## Detail Tugas (`/tasks/[id]`)
- Jalan setapak, judul serif besar, status · tenggat · PIC, penunjuk tahap.
- Satu halaman tanpa tab: Deskripsi (Ubah) · Daftar periksa (progres + tambah item) · Berkas dan pengajuan · Komentar.
  `?tab=…` lama tidak error; kontennya kini selalu tampil.
- Panel kanan: **Rincian** (Status, PIC, Tenggat, Prioritas, Project, Spreadsheet, Dibuat; yang bisa diubah tetap membuka kotak kecil), tombol aksi sesuai tahap + "Aksi lain", kartu waktu, kirim hasil/review, **Riwayat**.
- Semua tindakan (status, submit, review, PIC, checklist, komentar, tautan sheet) memakai server action yang sama.
- "Dibuat … oleh <nama>": nama pembuat tidak dimuat (belum ada di query), baru tanggalnya.

## Pratinjau & tes
- `/styleguide/phase03` (dev saja) merender Tugas Saya dan `?v=semua` dengan data contoh.
- `tests/unit/tugas-saya.test.ts` (14 tes): tab, pengelompokan, ringkasan kalimat, beban pekan, per project, format tanggal.
- `tsc` lulus · `vitest` 525/525 · `next build` lulus.

## Belum
Halaman Buat tugas (`/tasks/new`), Project, dan Kalender belum mengikuti desain Phase 03 (belum dikirim desainnya). Halaman Detail Tugas belum dilihat di browser dengan data asli (butuh Supabase); tampilan Tugas Saya dan Semua Tugas sudah dicek lewat data contoh (terang, gelap, mobile).
