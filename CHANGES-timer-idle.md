# Timer Focus: cegah lupa dijeda (web + aplikasi desktop)

## Aturan (dijalankan di database, jadi sama untuk web dan desktop)
| Kondisi | Yang terjadi |
|---|---|
| Tidak ada heartbeat > **30 menit** (tab ditutup, laptop tidur, app mati) | Sesi ditutup di **waktu heartbeat terakhir**, bukan sekarang (`auto_reason = 'idle'`) |
| Heartbeat ada, tetapi **4 jam** tanpa aktivitas nyata (`active = true`) | Sesi ditutup di *konfirmasi terakhir + 4 jam* (`auto_reason = 'limit'`) |
| **90 menit** tanpa aktivitas, pengguna kembali | Banner "Masih mengerjakan?" → **Masih dikerjakan** atau **Jeda sejak jam HH.MM** |
Waktu yang kebablasan tidak ikut tercatat. Pembersihan dilakukan "malas": tiap timer dibaca/dimulai/dijeda/di-heartbeat. Untuk pembersihan berkala,
jadwalkan `select time_sweep_all()` dengan pg_cron (opsional, contoh di akhir migrasi).

## Web
- `TimerGuard` dipasang di layout: heartbeat tiap 1 menit selama ada timer berjalan, di halaman mana pun. `active` = ada mouse/keyboard/sentuhan < 5 menit.
- Server action baru: `heartbeatTimer`, `jedaSejak` (di `time/actions.ts`). `sesiTerbuka()` kini membersihkan sesi basi lebih dulu.

## Aplikasi desktop — endpoint baru
Semua memakai Bearer token seperti endpoint desktop lain.
- `GET  /api/desktop/timer` → `{ active: {...} | null, rules: {...} }` (angka aturan dibaca dari sini, jangan di-hardcode)
- `POST /api/desktop/timer/start` `{ task_id }` · `/break` · `/stop`
- `POST /api/desktop/timer/pause` `{ at?: ISO }` — `at` = "jeda sejak"
- `POST /api/desktop/timer/heartbeat` `{ active: boolean }` → `{ ok, open }`

Yang perlu dilakukan di aplikasi desktop:
1. Saat timer berjalan, kirim **heartbeat tiap 60 detik**, juga saat jendela diminimalkan / ditutup ke tray.
2. `active = true` bila waktu idle sistem (mouse/keyboard) < 5 menit (`rules.active_window_seconds`). Ini yang membuat pekerja di Blender/VS Code
   tidak terpotong walau tab web tertutup.
3. Bila respons `open: false`, sesi sudah ditutup server → tampilkan timer berhenti.
4. Bila `now - confirmed_at > rules.ask_after_minutes`, tampilkan pertanyaan yang sama: "Masih dikerjakan" (heartbeat `active:true`) / "Jeda sejak HH.MM" (`pause` dengan `at = confirmed_at`).

## Memasang
1. Jalankan `supabase/migrations/0013_timer_idle_guard.sql` (`npx supabase db push --remote`). Sesi yang sedang berjalan saat migrasi diberi waktu aktif = saat migrasi.
2. Salin kode: `src/lib/waktu.ts`, `src/lib/waktu-data.ts`, `src/lib/desktop/http.ts`, `src/app/(workspace)/layout.tsx`, `src/app/(workspace)/time/actions.ts`,
   `src/components/waktu/TimerGuard.tsx`, `src/app/api/desktop/timer/**`, `tests/unit/waktu-idle.test.ts`.
