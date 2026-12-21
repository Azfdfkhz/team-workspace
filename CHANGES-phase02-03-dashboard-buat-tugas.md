# Dashboard "bento tenang" + Buat tugas

Sidebar (`Nav.tsx`) dan `TopBar.tsx` tidak diubah.

## Dashboard (`src/app/(workspace)/(dashboard)/page.tsx`)
Kartu: Fokus berikutnya (gelap, timer + tombol yang sudah ada), Tugas hari ini, Jam fokus (Sen–Min), Kemajuan project, Menunggu review, Pekan ini (strip 7 hari + agenda), Tim.
Logika murni ada di `src/lib/dashboard.ts` (dites di `tests/unit/dashboard.test.ts`).

Beda dengan desain, sengaja:
- Timer menghitung maju tanpa batas (prinsip "tanpa batas waktu, tanpa target" di Waktu), jadi tidak ada "25:00 / Sesi 1 dari 3" dan tidak ada garis target "10 jam".
- Status presence di kartu Tim belum ada datanya; diganti "N tugas aktif".
- Tombol Mulai/Submit di baris dihapus; aksinya tetap di halaman detail. Aksi server `startTask` ikut dihapus.
- Kartu "Perlu perhatian" dan "Aktivitas tim" tidak ada di desain; Aktivitas tetap di halaman /activity.

## Buat tugas (`src/app/(workspace)/tasks/new/page.tsx`)
Aksi server `create` dan semua nama field tidak berubah. Komponen baru di `src/components/task/BuatTugasFields.tsx`: `JudulField`, `TenggatField` (tanggal + jam → field `due`), `PicPicker` (chip + pencarian → field `assignees`).
Prioritas tetap 4 pilihan (Mendesak dipertahankan). `SheetSyncCard` punya prop `editorial` (halaman lain tidak berubah).
Pratinjau dev-only: `/styleguide/buat-tugas`.
