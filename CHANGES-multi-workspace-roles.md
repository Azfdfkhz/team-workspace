# Dua workspace + role kustom (Leader / 3D Asset / Script Develop)

## Yang berubah
1. **Banyak workspace** — satu orang bisa ada di beberapa workspace (mis. "Development Web" dan "Tugas Real"). Workspace yang sedang dibuka
   disimpan di database (`user_active_workspace`); semua halaman, RLS, dan RPC lama otomatis hanya melihat workspace aktif
   (`_active_ws()`), jadi data dua workspace tidak tercampur. Pengalih ada di sidebar (desktop) dan halaman **Lainnya** (HP).
   Leader dapat membuat workspace baru dari pengalih itu.
2. **Role kustom per workspace** — tabel `workspace_roles`. Role awal: **Leader**, **3D Asset**, **Script Develop**.
   Nama role bisa ditambah, diganti, dan dihapus (hanya bila tidak dipakai anggota) di **Team → Role & hak akses**.
3. **Hak per role** (centang): *Lihat semua tugas*, *Tambah tugas*, *Hapus tugas*. 3D Asset & Script Develop awalnya setara (semua dicentang).
   Dicek di database (RLS + RPC `create_task`, `delete_task`) dan di UI (tombol Buat tugas, menu Hapus tugas, menu Semua Tugas).
4. **Leader tetap yang berkuasa** — hanya Leader yang bisa mengundang, mengubah role anggota, mengelola role, menghubungkan Google Drive,
   mengubah pengaturan workspace, dan transfer kepemilikan. Hak role Leader tidak bisa dikurangi dan role Leader tidak bisa dihapus.
   Transfer kepemilikan sekarang **menukar role** (Leader lama menerima role Leader baru sebelumnya).

## Cara memasang
1. Jalankan `supabase/migrations/0012_multi_workspace_custom_roles.sql` (SQL Editor Supabase) **sekali**. Cadangkan database dulu.
2. Deploy kode. Tidak ada variabel lingkungan baru.
3. Data lama: Leader tetap Leader. **Management dan Member lama dimasukkan ke role "3D Asset"** — pindahkan ke "Script Develop" lewat Team.
   Karena kedua role setara, anggota yang dulu Member sekarang punya hak lihat/tambah/hapus tugas. Matikan centang di Team bila tidak diinginkan.
4. Workspace kedua: Leader buka pengalih workspace → ketik nama → Buat. Undang anggota ke tiap workspace secara terpisah
   (tautan undangan menyertakan role). Google Drive dihubungkan per workspace.

## Cara kerja teknis singkat
- Kolom enum `workspace_members.role` tetap ada sebagai "tingkat" yang dihitung otomatis dari role kustom
  (Leader → `leader`; boleh lihat semua → `management`; selain itu `member`), jadi kode lama yang memakai `has_role()` tetap jalan.
- `is_active_member()`, `has_role()`, `can_view_task()` kini hanya berlaku di workspace aktif. Fungsi lama yang memakai `limit 1`
  (`create_task`, `drive_*`, `create_folder`, `create_project`, `_my_ws`) diganti agar memakai workspace aktif.
- File baru: `WorkspaceSwitcher.tsx`, `tests/unit/roles-perm.test.ts`. Diubah: `session.ts`, `roles.ts`, `Nav.tsx`, `layout.tsx`, `team/page.tsx`,
  `tasks/new`, `tasks/[taskId]`, `calendar`, `settings`, `more`, `actions.ts`, `api/drive/*`, `lib/desktop/http.ts`.

## Rollback
Lihat komentar di bagian bawah file migrasi.
