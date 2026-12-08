# Perbaikan halaman Dokumen + tabel Script

## Google Docs
- **Semua tab tampil.** Sebelumnya hanya tab pertama (Docs API tanpa `includeTabsContent`). Sekarang chip tab di atas dokumen (`?dtab=<id>`), sub-tab menjorok dengan tanda ↳. Daftar isi mengikuti tab yang dibuka. Dokumen tanpa tab tetap satu tab.
- **Scroll dibatasi.** Isi dokumen punya area gulir sendiri (tinggi maks ± layar), jadi halaman tidak memanjang. Daftar isi + kartu samping menempel (sticky) di sebelah kanan dan tetap terlihat saat membaca.
- **Font lebih besar:** isi 17px (sebelumnya 15px), judul 28 / 23 / 20px, judul dokumen 38px, tabel di dalam dokumen 16px, tabel Sheets 15px, jarak baris lebih lega, lebar baca dibatasi ±46rem.
- **Warna lebih nyaman:** "kertas baca" lembut (`--doc-bg`) dengan teks gelap berkontras tinggi (`--doc-ink`), teks pendukung diperkuat (`--doc-muted`), tautan lebih jelas; ada varian untuk mode gelap.

## Tabel Script
- Tabel dengan kolom **PIC + Deadline + Kategori** (tanpa Status) sekarang terbaca di **Input & Output** (sebelumnya diabaikan karena tidak punya Status). Kolom dikenali per tabel, jadi urutan Kategori/PIC/Deadline boleh berbeda dengan tabel Asset.
  - Bisa diisi: PIC, Deadline, Kategori (dropdown bila ada di sheet, selain itu teks bebas).
  - Desc, Definition Of Done, Kebutuhan Implementasi, Link tampil di bawah nama (hanya baca).
  - Output: "baris terisi lengkap" (PIC + deadline terisi) dan jumlah per Kategori. Kartu progres di dokumen terkait tetap hanya menghitung tabel ber-Status.
- **Form Buat tugas menyesuaikan tabel.** Saat tabel Script dipilih muncul "Isian khusus tabel": Definition of Done, Kebutuhan implementasi, Kategori → ditulis ke kolomnya. Tabel Asset tidak menampilkan isian itu. Berlaku di form Buat tugas, panel Kalender, tombol "Tambahkan ke Spreadsheet" di detail tugas, dan API desktop (`sheet.extra`).
- **Migrasi baru: `supabase/migrations/0014_task_sheet_extra.sql`** (menambah kolom `task_sheet_links.extra` + fungsi `set_task_sheet_extra`). Jalankan sebelum dipakai. Tanpa migrasi, tugas tetap tersimpan dan sinkron jalan seperti biasa; hanya isian khusus Script yang tidak tersimpan (muncul peringatan).

## File
Diubah: `src/lib/google/api.ts`, `src/lib/documents/{doc-model,sheet-model,sheet-tables,task-sheet,task-sync,task-sheet-link,server}.ts`, `src/components/documents/{DocBody,DocToc,SheetIO}.tsx`, `src/components/task/SheetSyncCard.tsx`, `src/app/(workspace)/documents/{[id]/page.tsx,actions.ts}`, `src/app/(workspace)/tasks/sheet-actions.ts`, `src/app/api/desktop/{sheets/preview,tasks}/route.ts`, `src/app/globals.css`, `tailwind.config.ts`, tes di `tests/unit/{documents,task-sheet}.test.ts`.

## Login & Daftar (`src/app/(auth)/login/page.tsx`)
- **Masuk dan Daftar dipisah jelas:** dua tab besar di atas form (sebelumnya "Daftar" hanya tautan kecil di dalam form Password). Bisa dibuka langsung lewat `/login?mode=daftar`.
- Judul halaman berubah sesuai tab ("Masuk ke akun Anda" / "Buat akun baru") + kalimat penjelas.
- Form Daftar: email, password, **ulangi password**, tombol **Tampilkan/Sembunyikan** password.
- Masuk dengan password jadi cara utama; **kode lewat email** jadi pilihan kedua ("Lupa password atau tidak mau pakai password?").
- Pesan galat Supabase diterjemahkan ke kalimat Indonesia yang jelas (password salah, email belum dikonfirmasi, email sudah terdaftar, kode kedaluwarsa, dst.). Email yang sudah terdaftar sekarang terdeteksi saat daftar.
- Font lebih besar (isian & tombol 16px, tinggi 48px), tombol Google berlogo warna asli, di layar lebar ada panel samping berisi ringkasan fitur.
- Alur login (Google, password, OTP, redirect `next`) tidak berubah.
