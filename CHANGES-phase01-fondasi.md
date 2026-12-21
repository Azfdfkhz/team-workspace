# Phase 01 · Fondasi desain (Modern Editorial, Sage)

Hanya tampilan. Tidak ada perubahan logika bisnis, RLS, atau skema database.

## Yang berubah
- **Warna** (`globals.css`): skala Sage + netral kertas; semua token lama dipertahankan namanya (`canvas`, `surface`, `ink`, `muted`, `primary-deep`, …) dan nilainya diganti, jadi halaman lama ikut berubah tanpa disentuh. Peran desain → variabel dicatat di komentar atas berkas.
- **Mode gelap dipertahankan**, diturunkan dari skala Sage (latar 900-an, aksen Sage 400, tombol Sage 600). Blok gelap otomatis dan manual dibuat dari satu sumber dan dijaga identik oleh tes.
- **Tipografi**: Newsreader (judul, angka, pengantar) + Geist (kerja), di-host lewat `@fontsource-variable/*` (build tidak butuh internet). Skala 88/56/40/28/20/24/18/16/14/12 ada di `tailwind.config.ts` (`text-display`, `text-h1` … `text-lead`). Kelas baru: `.page-title`, `.page-sub`, `.section-title`, `.stat-number`, `.num`.
- **Radius**: 0 / 4 / 8 / 12 / penuh. Nama lama dipetakan (`rounded-xl` → 4, `rounded-2xl/3xl` → 8); dialog memakai `rounded-dialog` (12).
- **Bayangan → garis tipis**: `shadow-card` kini kosong; panel memakai `border border-line`. Menu dan dialog memakai `shadow-pop`.
- **Komponen**: tombol (utama, sekunder, `.btn-ghost`, `.btn-danger` bergaris, `.btn-sm/.btn-lg`, nonaktif sage pucat), kolom isian (`.label`, `.field-hint`, `.field-error`), lencana status (Dikerjakan kini biru informasi), `Avatar` + `AvatarMore`, `CheckMark` (tambah keadaan `mixed`), item navigasi (garis Sage di kiri), `ListHeader` (judul bagian + garis tegas), `TugasRow` (kotak centang, satu garis pemisah per baris).
- Halaman acuan `/styleguide` (hanya saat pengembangan; 404 di produksi) untuk dicocokkan dengan lembar desain.

## Menyimpang dari lembar desain (disengaja, demi kontras)
| Token | Desain | Dipakai | Alasan |
|---|---|---|---|
| Teks tersier (`faint`) | #6B7767 (4,34:1 di kertas) | #67735F (4,61:1) | di bawah AA 4,5:1 |
| Status selesai (`ok`) | #3E7A4B (4,31:1 di #E1EFE0) | #3A7347 | di bawah AA |
| Status review (`warn`) | #8F6310 (4,47:1) | #8A5F0F | di bawah AA |
| Batas kolom isian (`control`) | garis tegas #B9C1B3 (1,85:1) | #8A9680 (3,1:1) | batas isian ≥ 3:1 |
Kontras teks pada tombol Sage 700 sebenarnya 7,98:1 (lembar warna menulis 8,6:1).

## Belum (fase berikutnya)
Layout sidebar 248 px / grid 12 kolom, bilah atas, dan halaman-halaman (Phase 02–06). Sidebar saat ini baru mengikuti token baru. Belum diuji di browser dengan data asli.

## Verifikasi
`tsc --noEmit` lulus · `vitest` 511/511 · `next build` lulus · tangkapan layar `/styleguide` terang + gelap diperiksa.
