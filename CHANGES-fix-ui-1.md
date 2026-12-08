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
