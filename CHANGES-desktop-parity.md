# Desktop parity (island desktop mengikuti web)

Endpoint baru di `src/app/api/desktop/` (semuanya lewat Bearer token + RLS, tanpa service-role):
- `GET activities` — activity_logs (sama dengan halaman Activity), filter `type`, cursor `created_at`.
- `GET sheets` dan `GET sheets/preview` — daftar Google Sheets + pratinjau tab/tabel/kolom (logika sama dengan `previewTaskSheet`). Hanya Leader/Management.
- `POST tasks` menerima `sheet: { doc_id, tab, table? }` → `link_task_sheet` + `syncTaskToSheet`; kegagalan Google hanya menjadi `sheet_warning`.
- `lib/desktop/tasks.ts`: ringkasan tugas membawa `progress {done,total}` dan `updated_at`.
Belum dijalankan: `npm install`, typecheck penuh, vitest.

## Tahap 2: manajemen tugas
`PATCH/DELETE tasks/:id` (update_task / delete_task), `PUT tasks/:id/assignees`, `POST tasks/:id/archive`, `POST tasks/:id/checklist`, `PUT/DELETE tasks/:id/checklist/:itemId` — semuanya memanggil RPC yang sama dengan server actions web; Leader/Management (dicek ulang di database).
