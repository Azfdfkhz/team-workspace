# Fix UI — tugas, kalender, dokumen

1. Dashboard: teks "Aktivitas tim" tidak lagi keluar dari kartu (min-w-0, overflow-wrap, maksimal 3 baris).
2. Buat tugas: checklist per langkah (satu kolom per item, Enter = tambah, Backspace di kolom kosong = hapus) — `ChecklistInput`. Server membaca banyak field `checklist`.
3. Tanda centang PIC (dan checklist di detail tugas, ☑ di baris tugas, "Tersalin ✓") diganti ikon SVG — `CheckMark`/`PeerCheck`, tidak lagi karakter yang tampil seperti emoji.
4. Kalender: panel "Tambah tugas" punya kartu "Simpan ke Spreadsheet".
5. Dokumen: bagian folder & filter jenis file dihapus (halaman, route `/documents/folders/*`, dan aksi folder).
6. Semua Tugas: tiap kartu menampilkan project (atau "Tanpa project") + baris filter project dengan jumlah tugas.
7. Detail tugas: bila belum tertaut ke Spreadsheet, Leader/Management melihat "Tambahkan ke Spreadsheet" (action `linkSheet`).
Logika tautan sheet dipakai bersama lewat `lib/documents/task-sheet-link.ts`.

## Loading skeleton
- Kit baru `components/Skeleton.tsx` (Bar, Block, Panel, Shell, BarisTugas, Pil): kartu putih + bayangan yang sama dengan halaman asli.
- Kerangka per halaman: Dashboard, Semua Tugas, Tugas Saya, Kalender, Dokumen, Detail dokumen, Buat tugas, Detail tugas. `loading.tsx` lama di `(workspace)` jadi cadangan untuk halaman lain.
- `page.tsx` Dashboard dipindah ke route group `(dashboard)` supaya punya kerangka sendiri (URL tetap `/`). Hapus `src/app/(workspace)/page.tsx` lama jika menimpa proyek.

## Rapikan seluruh UI
- Simbol teks yang tampil seperti emoji (↗ ← → ▾ ▶ ●) diganti ikon SVG; ikon "Empty" kini ikon SVG (bukan emoji 📄).
- `.card` kini punya bayangan yang sama dengan halaman yang didesain ulang; judul halaman (`PageHeader`) lebih tegas.
- Teks panjang tanpa spasi tidak lagi melebar keluar kartu (aturan global di `main`).
- Halaman lama diseragamkan gayanya: Notifikasi (titik status), Activity (avatar + teks membungkus), Pencarian (baris tidak jebol), Lainnya (daftar tautan dengan panah), Team (avatar, lencana status, kontrol membungkus rapi).

## Skeleton disamakan dengan bentuk kartu
Setiap `loading.tsx` kini memakai kelas pembungkus yang sama dengan kartu aslinya (radius 24/28/32px, padding, bayangan, grid kolom, tinggi baris). Dashboard: hero bergradien + Up next, timer, fokus, 4 ringkasan (tanpa bayangan), daftar 28px, kalender mini, kartu perhatian, aktivitas. Tugas Saya: satu kartu besar berisi semua. Kalender, Dokumen, Buat tugas, dan Detail tugas mengikuti `.card`. Komponen: `Box`, `Card`, `KepalaHalaman`, `BarisTugas`, `Pil` di `components/Skeleton.tsx`.
