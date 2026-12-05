# Beberapa tabel dalam satu tab (Asset 3D, Asset UI, Script)

Sebelumnya aplikasi hanya mengenali **satu tabel per tab** (judul kolom pertama yang ketemu). Sekarang satu tab boleh berisi beberapa tabel bertumpuk,
dan di form **Buat tugas** muncul pilihan **"Tabel di tab ini"**.

## Cara kerja
- **Tabel** = baris judul kolom (kolom "Nama…" + minimal satu dari Deskripsi / PIC / Deadline / Status / Link). Semua baris judul di tab dikenali, bukan hanya 60 baris pertama.
- **Nama tabel** = baris teks tepat di atas judul kolom (mis. `ASSET 3D`, maksimal 3 baris di atasnya). Tanpa baris itu, nama = teks kolom Nama-nya (mis. `To do list`).
- Tiap tabel punya **kolom sendiri**: PIC/Deadline/Status tidak harus di huruf kolom yang sama. Kolom yang tidak ada di sebuah tabel (mis. Status) dilewati.
- **Baris tujuan** dicari hanya di dalam tabel yang dipilih. Satu baris kosong pemisah di atas tabel berikutnya selalu disisakan.
  Bila tabel penuh, **satu baris disisipkan** di bawahnya (tabel di bawahnya bergeser turun, tidak tertimpa); format + dropdown disalin dari baris di atasnya.
- **Dropdown** (Status/PIC) dibaca dari tabel itu sendiri, bukan dari tabel lain.
- Pengenalan judul diperluas: `To do list` / `To-do` dikenali sebagai Nama, `Desc` sebagai Deskripsi.
- Disimpan tanpa migrasi database: kolom `tab_title` berisi `Nama Tab › Nama Tabel` untuk tab yang punya beberapa tabel; tab dengan satu tabel tetap `Nama Tab` (tautan lama tetap jalan).
- Jangan ganti **judul tabel** di sheet setelah ada tugas yang tertaut; bila diganti, sinkron gagal dengan pesan yang menyebut tabel apa saja yang ada.

## File
Diubah: `src/lib/documents/task-sheet.ts` (detectTaskTables, resolveTable, joinTabRef/splitTabRef, pickTargetRow/findTaskRow/columnOptions menerima `limit`),
`src/lib/documents/task-sync.ts`, `src/lib/google/api.ts` (prepareNewRow: `insert`), `src/app/(workspace)/tasks/sheet-actions.ts`,
`src/app/(workspace)/tasks/new/page.tsx`, `src/components/task/SheetSyncCard.tsx`, `tests/unit/task-sheet.test.ts` (+12 tes).
Tidak ada migrasi baru.

## Tampilan Dokumen (Input & Output dan Tabel)
- **Input & Output** sekarang per tabel: baris data tiap tabel berhenti di tabel berikutnya, jadi judul kolom (`No / Nama Asset / PIC ...`) dan baris tabel lain tidak lagi muncul sebagai data. Di atas daftar ada chip pilihan tabel (`?table=`), lengkap dengan jumlah barisnya.
- Tabel yang tidak punya kolom PIC + Deadline + Status (mis. Script tanpa Status) tidak tampil di Input & Output; ada petunjuk teks di atas daftar.
- Rentang sel yang dikenali, ringkasan persen selesai, dan opsi dropdown dihitung per tabel. Kartu progres di dokumen terkait menjumlahkan semua tabel.
- Simpan dari Input & Output menulis ke tabel yang sedang dibuka (`saveSheetEdits(..., table)`); bila judul tabel diubah di sheet, simpan ditolak dengan pesan agar memuat ulang.
- Tampilan **Tabel**: judul kolom dan judul tabel berikutnya diberi gaya header/judul, tidak dihitung sebagai data.
- Kode deteksi tabel dipindah ke `src/lib/documents/sheet-tables.ts` (diekspor ulang dari `task-sheet.ts`). Tes baru ada di `tests/unit/documents.test.ts`.
