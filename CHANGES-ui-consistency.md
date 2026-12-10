# UI/UX & konsistensi — Phase 0 audit + perbaikan tahap pertama

Hanya perubahan tampilan/interaksi. Tidak ada perubahan logika bisnis, RLS, atau skema database.

## Temuan audit → perbaikan
| ID | Halaman | Kategori | Sev. | Temuan | Perbaikan | Status |
|---|---|---|---|---|---|---|
| QA-001 | Sidebar | UX | Med | Dua indikator aktif sekaligus di "Tugas Saya" (`hijauSaja`) | Dihapus; satu `aria-current` | Fixed (perlu uji visual) |
| QA-002 | Sidebar | UX | Low | "Tugas Saya" dan "Semua Tugas" memakai ikon sama | Ikon `board` baru | Fixed |
| QA-003 | Sidebar | Functional | Med | Pencocokan rute `startsWith` tanpa batas segmen | `p === h \|\| startsWith(h + '/')` | Fixed |
| QA-004 | Sidebar | UX | Med | Project terpilih tak bertanda; Notifikasi tak ada di menu | Penanda aktif via `?project=`; grup Utilitas + Notifikasi | Fixed |
| QA-005 | Sidebar/More | UX | Low | Label campur EN/ID (Focus, Calendar, Settings…); More tak mengikuti izin sidebar | Label diseragamkan; More memakai izin yang sama; "Lainnya" menyala di halaman turunan | Fixed |
| QA-006 | Global | Visual | Med | 11 varian radius, 17 ukuran huruf arbitrer (hingga 9px) | Skala radius 5 tingkat; ukuran huruf ≥ 12px dari skala Tailwind | Fixed |
| QA-007 | Semua halaman | Visual | Med | 14 gaya judul halaman berbeda | Kelas tunggal `.page-title` / `.page-sub` | Fixed |
| QA-008 | Dashboard | Visual | Low | Warna keras `#4f6fe0` | Token `info` | Fixed |
| QA-009 | Semua Tugas | Functional | High | Total & chip project dari `limit(200)` tanpa pemberitahuan | `count: 'exact'` + teks "Menampilkan N dari M" | Fixed |
| QA-010 | Semua Tugas | A11y | Med | `aria-label` kolom = kunci mentah (`in_progress`) | Label terbaca + jumlah tugas | Fixed |
| QA-011 | Semua Tugas | Responsive | Med | Papan 5 kolom ×170px, geser tanpa petunjuk di ponsel | Kolom lebar ~78vw dengan snap, wilayah bernama & fokusable | Fixed (perlu uji perangkat) |
| QA-012 | Semua Tugas | Visual | Low | Penghitung `+N` 24px vs avatar 28px (audit-001) | Disamakan 28px | Fixed |
| QA-013 | Global | UX | High | Tidak ada `error.tsx`/`not-found.tsx` | Batas galat + 404 dengan jalan keluar | Fixed |
| QA-014 | Dokumen, Riwayat Waktu | UX | High | Hapus tanpa konfirmasi | Komponen `ConfirmAction` (`<dialog>`) | Fixed |
| QA-015 | Test | Technical | Med | 3 berkas tes gagal (alias `@/`, JSX) | `vitest.config.ts` | Fixed — 16/16 berkas, 200 tes lulus |

## Komponen bersama baru
`ConfirmAction`, `SuccessBanner`, `ErrorState`, `Empty` (dengan `action`), kelas `.page-title`/`.page-sub`.

## Belum dikerjakan (terbuka)
- Hapus role di Team masih tanpa konfirmasi (tombol bersarang di dalam form simpan; perlu restrukturisasi form).
- Dashboard `limit(500)`, Aktivitas/Notifikasi `limit(100)`, Dokumen `limit(300)`: belum ada "muat lebih banyak".
- Matriks izin per halaman (spec §10) dan uji responsif 5 viewport (spec §7) belum dilakukan — butuh aplikasi berjalan dengan Supabase.
- Perbandingan piksel dengan mockup desain belum dilakukan.

## Verifikasi
`tsc --noEmit` lulus · `vitest` 200/200 · `next build` lulus bila `next/font` Poppins tidak perlu diunduh (sandbox tanpa internet; dibangun dengan font di-stub sementara, `layout.tsx` dikembalikan).
Belum diuji di browser.
