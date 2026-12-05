# Redesain Pengaturan (4 tab)

Mengikuti mockup "Team Workspace – UI/UX Redesign": Akun saya, Notifikasi, Workspace, Integrasi (`/settings?tab=...`).

## Perlu dijalankan
- `supabase/migrations/0010_notification_preferences.sql` (tabel preferensi, fungsi `set_notification_pref`, `_notify` menghormati preferensi). Aman dijalankan ulang.

## Yang sudah berfungsi
- Akun: ubah nama tampilan, tema (kartu pratinjau), tombol Tutorial, Keluar.
- Notifikasi: 7 saklar tersimpan otomatis. Yang sudah berefek: Tugas baru, Revisi/disetujui, Submission baru.
- Workspace: Leader mengubah nama/deskripsi (bar simpan muncul saat ada perubahan); Member/Management melihat info baca-saja + nama Leader.
- Integrasi (Leader): kartu Drive, ringkasan dokumen, "Putuskan koneksi" dilipat. Member melihat tab terkunci.

## Belum ada (sengaja tidak dibuat dulu)
- Upload foto profil dan logo workspace (butuh bucket Storage); sementara memakai inisial.
- Zona waktu bisa diubah: aplikasi masih memakai WIB di semua tempat, jadi kolomnya baca-saja.
- Saklar "Mendekati deadline", "Tugas terlambat", "GDD diperbarui", "Asset diubah" tersimpan tetapi pengirim notifikasinya belum ada (ditandai "Segera hadir").
- "Zona berbahaya" workspace (belum ada fungsi hapus/pindah Leader). "Terakhir sinkron" diganti "Terhubung sejak" karena tidak ada datanya.
