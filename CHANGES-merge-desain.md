# Merge: desain-teamspace + main (Dokumen)

Dasar = branch desain-teamspace (tampilan Poppins/sage-green, Nav baru, TopBar, lencana review, PendingButton, perbaikan `profiles!user_id`, redirect `?code=` di middleware).
Ditambahkan dari main: halaman Dokumen (`documents/`, `components/documents`, `lib/documents`, `lib/google/api.ts`, migration 0006, tes), OAuth scope Docs/Sheets + `missingScopes`, `accountEmail`, pencarian & activity dokumen, teks Settings, `/files` -> `/documents`.
Disatukan manual: Nav (link `/documents`), Icon (+close, external, folder, info, copy), globals.css (+warna blue/purple/indigo terang & gelap, `.doc-table`, `.sheet-table`), tailwind.config.ts (+blue/purple/indigo).
Belum dijalankan: `npm install`, typecheck, vitest, dan tampilan halaman Dokumen dengan tema baru (tidak ada akses jaringan saat penggabungan).
