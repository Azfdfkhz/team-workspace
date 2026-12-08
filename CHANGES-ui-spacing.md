# Perbaikan tata letak & jarak teks (Detail Tugas, Tugas Saya)

Hanya tampilan; server actions & database tidak berubah.

## Global
- `tailwind.config.ts`: tinggi baris Poppins diperlonggar (xs 18px, sm 22px, base 24px). Berlaku di seluruh aplikasi.
- `globals.css`: `.badge` diberi `leading-4` agar tinggi lencana tetap; judul h1–h4 line-height 1.3.

## Tugas Saya (`MyTasksView`, `TugasRow`)
- Baris: padding simetris (hapus `pb-1.5` yang membuat teks tidak sejajar dengan cincin/tombol), judul `leading-5`, jarak judul-meta 4px.
- Kolom lencana status & tombol aksi berlebar tetap (sm+) sehingga rata lurus antar baris; tombol min-w 88px, tinggi 32px.
- Meta (proyek · deadline · checklist · prioritas) boleh membungkus, tidak terpotong.
- Subjudul "N tugas aktif" memakai `text-muted` (kontras lebih baik dari `faint`), label bagian tidak lagi 11px/`mb-[17px]`.
- Tab filter di ponsel bisa digeser horizontal; tinggi 36px.
- Kotak ringkasan: urutan DOM dt → dd (angka tetap di atas secara visual).
- Skeleton (`loading.tsx`, `Skeleton.tsx`) disesuaikan.

## Detail Tugas (`tasks/[taskId]/page.tsx`)
- Kartu kepala: hapus `mt-3` berlebih, jarak antar blok 24px, judul `leading-snug`, tombol aksi turun ke baris sendiri di ponsel.
- Stepper + kalimat pendamping dikelompokkan; garis stepper tepat di tengah titik; deretan chip diberi garis pemisah.
- Tab: jarak lebih lega, bisa digeser di layar sempit.
- Deskripsi `leading-7`; Checklist: baris `min-h-10`, teks panjang membungkus rapi, tombol Edit rata; jarak progres/daftar 12px.
- Submission: nama submission dan metadata dipisah dua baris; Komentar: nama + waktu sebaris, isi `leading-6`.
- Kolom kanan tidak lagi `sticky` (kolom yang lebih tinggi dari layar sebelumnya tidak bisa digulir sampai bawah); titik Aktivitas sejajar dengan baris teks.

Belum dijalankan: `npm install`, build, dan lihat di browser (tidak ada akses jaringan di sini); hanya cek sintaks.

## Perbaikan build
- Hapus `src/app/(workspace)/page.tsx` (salinan lama yang identik dengan `(dashboard)/page.tsx`). Keduanya sama-sama melayani `/`, sehingga build gagal: "Error occurred prerendering page /" / "clientModules". Sesuai catatan CHANGES-fix-ui-1.md.
