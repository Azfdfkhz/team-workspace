# Simpan tugas ke Spreadsheet

Saat **Buat tugas**, kartu baru "Simpan ke Spreadsheet": nyalakan, pilih Google Sheets (dari halaman Dokumen) dan tab-nya.
Tugas otomatis menjadi satu baris di sheet itu.

## Cara kerja
- **Kolom dicocokkan dari judul kolom**: Nama*, Deskripsi/Keterangan, PIC, Deadline, Status, Link/URL (+ No). Kolom lain (mis. Jumlah, Gambar Referensi) tidak disentuh.
- **Baris tujuan**: baris kosong pertama di bawah judul kolom (template yang sudah bernomor 1..N dipakai dulu). Bila penuh, baris baru di bawah data terakhir (nomor lanjut, tampilan + dropdown disalin dari baris di atasnya).
- **Link file**: setiap PIC mengirim hasil, kolom Link diganti dengan link hasil terbaru (Drive / URL luar; bila hanya teks/file kecil: link ke halaman tugas).
- **Status** ikut berubah (Dikerjakan, Direview, Revisi, Selesai, ...) dengan mencocokkan pilihan dropdown di sheet. Pilihan yang tidak cocok dibiarkan. Sheet tanpa "Revisi": kembali ke "Dikerjakan".
- **Edit tugas / ganti PIC** memperbarui Nama, Deskripsi, Deadline, PIC di baris yang sama.
- **Satu arah** (aplikasi -> sheet). Baris dicari lagi lewat judul bila ada yang menyisipkan/menghapus baris di sheet.
- Gagal menulis (belum dibagikan sebagai Editor, API mati, ...) **tidak membatalkan tugas**: muncul peringatan kuning; di halaman tugas ada info baris + tombol "Sinkronkan ulang".
- Aplikasi desktop (API `/api/desktop/...`): kirim hasil, ubah status, dan review ikut memperbarui sheet; respons memuat `sheet_warning`.

## Yang harus dilakukan
1. Jalankan `supabase/migrations/0008_task_sheet_sync.sql` (hanya menambah tabel `task_sheet_links` + 4 fungsi).
2. Bagikan spreadsheet sebagai **Editor** ke akun Google yang terhubung di Settings.
3. Izin OAuth `spreadsheets` sudah ada; Google Sheets API harus aktif di Google Cloud project.
4. Opsional: isi `NEXT_PUBLIC_APP_URL` agar link ke halaman tugas terisi bila hasil berupa teks saja.

## File
Baru: `supabase/migrations/0008_task_sheet_sync.sql`, `src/lib/documents/task-sheet.ts` (logika murni), `src/lib/documents/task-sync.ts`,
`src/app/(workspace)/tasks/sheet-actions.ts`, `src/components/task/SheetSyncCard.tsx`, `tests/unit/task-sheet.test.ts`.
Diubah: `tasks/new/page.tsx`, `tasks/[taskId]/{actions,page}.ts(x)`, `(workspace)/actions.ts`, `lib/google/api.ts`, `components/ui.tsx`, 3 route desktop.

# Leader sebagai PIC, tanpa review, tetap bisa revisi (migration 0009)
- **PIC**: daftar PIC (form Buat tugas, halaman tugas, Kalender, API desktop `/meta`) kini memuat semua anggota aktif: Member, Management, dan Leader.
- **Tanpa review untuk Leader**: bila yang mengirim hasil berperan Leader, submission langsung disetujui dan tugas `completed` (tercatat di riwayat sebagai disetujui otomatis). Member/Management tetap lewat review.
- **Revisi**: Leader punya tombol **Revisi** pada tugas selesai yang ia kirim sendiri -> status `revision` -> kirim ulang -> langsung selesai lagi. API desktop: `POST /api/desktop/tasks/{id}/revise` + field `can_revise_own`.
- Sinkron Spreadsheet ikut: status "Selesai" / "Revisi" dan link file terbaru.
- Jalankan `supabase/migrations/0009_leader_self_review.sql`.
