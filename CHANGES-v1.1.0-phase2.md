# Perubahan — Phase 1 (bug) & Phase 2 (Task Management)

## Bug diperbaiki (akar masalah)
| File | Masalah | Perbaikan |
|---|---|---|
| `src/lib/desktop/http.ts` | `dbError`: "Transition x -> y is not allowed" cocok dengan pola `Not allowed` sehingga jadi 403, seharusnya 409. Pesan baru (`Title is required`, `Members may only…`) jatuh ke 500. | Urutan pola diperbaiki (konflik/validasi dicek sebelum izin), pola ditambah. 1 tes yang gagal kini lulus. |
| `projects/page.tsx` | Insert project tidak membaca `error`; gagal = tampak sukses. | Cek error + validasi + `ErrorBanner`. |
| `settings/page.tsx` | Update workspace tanpa cek error; RLS menolak = 0 baris tanpa error, tampak sukses. | Cek error DAN jumlah baris; pesan sukses. |
| `tasks/new/page.tsx` | Deadline `datetime-local` ditafsirkan memakai zona server (UTC) → bergeser 7 jam. | `src/lib/datetime.ts`: input = WIB (selaras Calendar). |

## Fitur baru (migration `0005_task_management.sql`)
Semua lewat RPC `security definer`; otorisasi, activity log, dan notifikasi dibuat di database.
- `update_task` — edit judul/deskripsi/prioritas/deadline/project (Leader/Management). Log `task.updated` + notifikasi ke assignee; tanpa perubahan = tanpa log.
- `set_task_assignees` — tambah/lepas assignee, notifikasi `task.assigned` / `task.unassigned`.
- `set_task_archived` — arsip & restore; trigger DB `archived_task_guard` membuat tugas arsip read-only (status, edit, checklist, assignee).
- `add_checklist_item`, `rename_checklist_item`, `delete_checklist_item` — Leader/Management.
- `add_comment` (+ notifikasi `comment.added` ke assignee & pembuat tugas, kecuali penulis), `edit_comment` (hanya penulis, `edited_at`), `delete_comment` (penulis atau Leader/Management).
- Policy `cm_insert` dihapus: komentar hanya bisa dibuat lewat RPC agar notifikasi/log tidak terlewat. API desktop `/comments` ikut memakai RPC.

## UI (struktur lama dipertahankan)
Task Detail: panel "Edit tugas", "Ubah assignee", edit/hapus checklist + tambah item, edit/hapus komentar, tombol arsip/restore, banner tugas arsip. All Tasks: filter "Tampilkan arsip".

## Pengujian
- `npm run typecheck` bersih, `next build` sukses, `vitest` 64/64 lulus.
- `tests/db/0005_task_management.test.sql`: 40 skenario pada Postgres 16 nyata (Leader/Management/Member/orang luar): izin, validasi, RLS, penerima notifikasi, log, arsip. Semua PASS.
- Bug di draf awal migration (`text[] || 'literal'`) ditemukan oleh tes ini dan sudah diperbaiki.

## Belum dikerjakan / keterbatasan
- Hapus tugas permanen: sengaja ditunda (file di Storage/Drive bisa yatim). Kebijakan saat ini = arsip.
- Tes DB memakai stub skema Supabase (`auth.uid()`, `storage`), bukan Supabase sungguhan; verifikasi sekali di project Supabase Anda setelah `db push`.
- UI belum diuji di browser/E2E (Playwright belum ada); yang terverifikasi: typecheck, build, unit, tes DB.
- Phase 3–6 (Projects detail, Calendar grid, notifikasi lain, Team/role-change log, pagination, realtime) belum disentuh.

---

# Perubahan UI (mengikuti mockup "Teamspace")
Hanya lapisan tampilan; semua data tetap dari database (tanpa dummy) dan semua aksi lama tetap berjalan.
- **Tema** (`globals.css`): palet mint/hijau, kartu putih membulat; mode gelap tetap didukung (token `--art-*` untuk ilustrasi).
- **Shell** (`Nav.tsx`, `TopBar.tsx`, `layout.tsx`): sidebar melayang (workspace + peran + jumlah anggota, Utama, Project dengan titik warna & jumlah tugas aktif, Workspace, profil + tombol keluar); topbar berisi pencarian (Ctrl/⌘+K), lonceng notifikasi dengan titik merah bila ada yang belum dibaca, dan avatar. Bottom nav mobile dipertahankan.
- **Dashboard** (`page.tsx`): sapaan sesuai jam WIB, kartu "Up next" (deadline terdekat), 4 kartu statistik, daftar tugas dengan filter (Member: Semua/Dikerjakan/Revisi/Terlambat; Management: Semua/Review/Revisi/Terlambat) dan tombol aksi per status (Lihat revisi / Submit / Mulai / Review), kalender bulanan dengan titik deadline (navigasi bulan), kartu "Perlu perhatian", "Aktivitas tim".
- **Baru**: halaman `/search` (tugas, file, anggota; memakai RLS pengguna), teks aktivitas yang mudah dibaca (`lib/activity.ts`, dipakai juga di halaman Activity), label deadline WIB (`lib/datetime.ts`).
- Diverifikasi dengan render browser headless (desktop, mobile 390px, mode gelap) memakai data contoh; `tsc`, `vitest` (64), dan `next build` lolos.
- Belum diuji dengan Supabase sungguhan di browser; halaman selain Dashboard hanya mewarisi tema/kartu baru (belum didesain ulang satu per satu).
