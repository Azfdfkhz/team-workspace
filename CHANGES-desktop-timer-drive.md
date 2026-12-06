# Desktop: timer sama dengan website + upload ke Google Drive (tanpa batas 10 MB)

## Route baru / berubah (semua di `src/app/api/desktop/`)
| Route | Perubahan |
|---|---|
| `GET timer/sessions` | **Baru** (sebelumnya hanya ada di `website-patch/` aplikasi desktop dan belum terpasang, jadi "Sesi hari ini" dan tombol Lanjutkan kosong). Sesi hari ini (WIB) + `reference` + `task_focus_seconds`. |
| `GET timer` | `active.task_focus_seconds` = total fokus SELESAI pada tugas yang berjalan (semua hari). Jam di desktop mulai dari angka ini, sama dengan kartu timer website (`TimerCard` memakai `fokusTotal`). |
| `POST timer/start` | Seperti `mulaiFokus` di website: bila status tugas berubah jadi Dikerjakan, baris Spreadsheet ikut diperbarui (`syncTaskToSheet(['status'])`; gagal = diabaikan, timer tetap jalan). |
| `POST drive-upload` | **Baru.** Mulai upload bertahap ke Google Drive: `{task_id, file_name, file_size, mime_type?}` -> `{token}`. 409 `drive_not_connected` bila Drive belum dihubungkan. Hak: PIC tugas atau Management/Leader (sama dengan `/api/drive/upload`). |
| `PUT drive-upload` | **Baru.** Satu potongan (desktop: 4 MB) dengan header `x-upload-token`, `x-start`. Body kosong = tanya bagian mana yang sudah diterima Google. Selesai -> `{done:true, receipt}`. |
| `POST drive-upload/complete` | **Baru.** `{task_id, receipt}` -> mencatat `task_attachments` (`google_drive`) + `attachment_versions`; respons `{version_id, file_name}` sama dengan `uploads/complete`, jadi Kirim untuk review tidak berubah. |
| `POST uploads` + `uploads/complete` | Tidak diubah. Hanya dipakai desktop sebagai **cadangan** bila Drive belum terhubung (tetap maks 10 MB, bucket `task-files`). |

Tidak ada migrasi baru. Perlu migrasi 0011 + 0013 (sudah ada) dan Google Drive terhubung di Settings.

## Memasang
Salin folder `src/app/api/desktop/timer/**` dan `src/app/api/desktop/drive-upload/**` ke repo website. Tidak ada env baru.

## Belum dijalankan
Sandbox tidak punya `node_modules` website: route ini belum di-typecheck atau dites. Impor dicocokkan manual dengan ekspor `lib/desktop/http`, `lib/google/*`, `lib/upload-shared`, `lib/waktu-data`, `lib/documents/task-sync`.
