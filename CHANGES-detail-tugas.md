# Detail tugas — mengikuti desain "Detail Tugas" (Dikerjakan · Direview · Revisi diminta)

Halaman: `src/app/(workspace)/tasks/[taskId]/page.tsx` (ditulis ulang). Server actions & database TIDAK berubah.

- **Kartu ringkasan**: breadcrumb, judul + lencana status, penunjuk tahap (To do → Dikerjakan → Direview → Selesai), kalimat pendamping sesuai tahap, chip Project / Prioritas / Deadline / PIC.
  - Chip bisa diubah langsung oleh Leader/Management (kotak kecil + Simpan); Member hanya melihat.
  - Tombol utama berubah menurut tahap: *Mulai kerjakan* · *Kirim untuk review* · *Kirim ulang* · *Minta revisi* + *Setujui* (reviewer).
  - Menu “···”: ubah status, arsipkan, hapus (konfirmasi tetap ada).
- **Tab** Detail · Submission · Komentar (dengan jumlah). Detail = Deskripsi (Edit judul+deskripsi) + Checklist.
- **Kolom kanan** sesuai tahap:
  - Dikerjakan → “Kirim hasil kerja” (kotak seret-lepas file, link desain, catatan, folder Drive).
  - Direview → “Review submission #N” (berkas, catatan PIC, feedback, Minta revisi / Setujui). PIC melihat versi baca-saja.
  - Revisi → kartu merah “Catatan revisi dari …” + “Kirim ulang” (submission berikutnya #N+1).
  - Selesai → “Hasil akhir”.
  - Semua tahap → kartu **Aktivitas** (8 kejadian terakhir tugas ini).
- File lain: `components/UploadBox.tsx` (kotak seret-lepas), `components/DriveFolderLink.tsx`, `components/task/TaskStepper.tsx`, `lib/task-detail.ts`, `lib/activity.ts` (+`shortActivity`), `components/Icon.tsx` (+ikon upload), tes `tests/unit/task-detail.test.ts`.

Catatan: kolom “Teks” pada form kirim dihapus mengikuti desain (isi teks cukup lewat “Catatan untuk reviewer”; action `submit` tetap mendukung `text`).
Checklist hanya bisa ditambah Leader/Management (aturan database 0005 tidak diubah).
Belum dijalankan: `npm install`, typecheck penuh, vitest, dan tampilan di browser (tidak ada akses jaringan di sini).
