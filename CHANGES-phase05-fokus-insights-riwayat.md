# Phase 05 — Desain baru Fokus, Riwayat Waktu, Insights

## Yang berubah
- **Fokus** (`/focus`): kartu hijau hitung-mundur (Fokus 25 · Istirahat 5 · Istirahat panjang 15), pemilih tugas, Selesaikan tugas / Jeda-Mulai / Lewati, 3 titik sesi, chip suara latar (hujan ringan, WebAudio), layar penuh, bisukan notifikasi. Kolom kanan: Target hari ini (4 jam), Daftar periksa (centang tersimpan), Catatan sesi (simpan otomatis), Sesi hari ini.
- **Riwayat Waktu** (`/time`): tab Hari / 7 hari / Bulan, 4 angka ringkas, filter project, grafik batang per project, daftar per hari, kartu Per project, **Catat manual**, menu "…" (ubah manual, catatan, hapus), Ekspor CSV.
- **Insights** (`/insights`): judul otomatis dari pola, 4 KPI vs periode sebelumnya, jam fokus per pekan, Pengamatan, peta panas jam × hari, Pembagian waktu. Toggle **Saya / Tim** (Tim hanya Leader/Management).
- Palet warna project (`colorFor`) disamakan dengan token tema (sage, biru, ochre, ungu, teal, terakota) → konsisten di sidebar, kalender, dan grafik.

## Database — migrasi 0016 (jalankan SEBELUM memasang kode)
`supabase/migrations/0016_time_notes_manual.sql`: kolom `source`, `note`, `planned_seconds` di `time_sessions`; fungsi `time_set_plan`, `time_set_note`, `time_break_on`, `time_add_manual`, `time_update_manual`. Tidak mengubah fungsi lama; aman diulang. Rollback ada di kepala berkas.

## Keputusan yang perlu kamu ketahui
- Hitung-mundur hanyalah tampilan di atas sesi yang sama; waktu tetap dicatat per sesi seperti sebelumnya. Setelah jeda, "Lanjutkan" memakai sisa blok (maks. 2 jam).
- "Selesaikan tugas" menghentikan timer lalu membuka detail tugas (tugas dikirim ke review dari sana; tidak ada penyelesaian langsung).
- Target 4 jam/hari adalah konstanta (`TARGET_HARIAN_DETIK` di `lib/waktu.ts`), belum bisa diatur per orang.
- Tugas selesai & tepat waktu di Insights memakai `tasks.updated_at` saat status Selesai (tidak ada kolom `completed_at`).
- Tampilan Tim hanya menampilkan metrik tugas. Waktu fokus tetap pribadi (RLS 0011).
- Hapus sesi tetap tersedia untuk semua sesi (bukan hanya manual), agar fitur koreksi lama tidak hilang.
- Sidebar/topbar tidak diubah (mockup memakai cangkang yang berbeda dari kode sekarang).

## Verifikasi
`tsc --noEmit` lulus · `vitest` 24 berkas / 548 tes lulus (tes baru: `tests/unit/insights.test.ts`) · `next build` lulus · sintaks 0016 diparse dengan pglast.
Dilihat di browser dengan backend Supabase palsu (desktop + 390px). **Belum diuji**: migrasi di Postgres nyata, aksi tulis (mulai/jeda, catat manual, catatan) ke Supabase, mode gelap.
