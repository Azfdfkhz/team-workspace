// Calm Productivity — aturan hitung waktu kerja. Fungsi murni (tanpa database) supaya mudah dites.
// Semua pengelompokan hari memakai WIB (sama dengan Kalender & Tugas Saya).
import { MONTHS_ID, todayKey, wibKey } from './datetime';
import { awalBulan, awalPekan, awalWibIso, tambahHari } from './kalender';

export type Jenis = 'focus' | 'break';
export type Sesi = {
  id: string; task_id: string; kind: Jenis; started_at: string; ended_at: string | null; end_reason?: string | null;
  task_title?: string | null; project_name?: string | null; project_id?: string | null;
  /** 'manual' = dicatat tangan (0016); selain itu hasil timer. */
  source?: 'timer' | 'manual'; note?: string | null; planned_seconds?: number | null;
};

/** Lama sesi dalam detik (sesi yang masih berjalan dihitung sampai `now`). */
export const detik = (s: Pick<Sesi, 'started_at' | 'ended_at'>, now = Date.now()): number =>
  Math.max(0, Math.floor(((s.ended_at ? Date.parse(s.ended_at) : now) - Date.parse(s.started_at)) / 1000));

/** "1 j 24 m" · "42 m" · "< 1 m" · "—" (nol). Menit dibulatkan; jika ada jam, menit selalu dua digit ("1 j 00 m"). */
export function jam(sec: number): string {
  if (!(sec > 0)) return '—';
  const m = Math.round(sec / 60);
  if (m === 0) return '< 1 m';
  const h = Math.floor(m / 60);
  return h ? `${h} j ${String(m % 60).padStart(2, '0')} m` : `${m} m`;
}

/** "01:24:36" untuk jam digital. */
export function jamDigital(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** "10.06" (WIB) dari ISO. */
export function jamMenit(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

const fokus = (s: Sesi) => s.kind === 'focus';
/** Total detik fokus per tugas. */
export function fokusPerTugas(sesi: Sesi[], now = Date.now()): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sesi) if (fokus(s)) m.set(s.task_id, (m.get(s.task_id) ?? 0) + detik(s, now));
  return m;
}

export type Hari = { key: string; fokus: number; istirahat: number; sesi: number };
const kosong = (key: string): Hari => ({ key, fokus: 0, istirahat: 0, sesi: 0 });
/** Sesi dihitung pada hari (WIB) saat sesi itu DIMULAI, termasuk bila berlanjut melewati tengah malam. */
export function ringkasHari(sesi: Sesi[], key: string, now = Date.now()): Hari {
  const h = kosong(key);
  for (const s of sesi) {
    if (wibKey(s.started_at) !== key) continue;
    const d = detik(s, now);
    if (fokus(s)) { h.fokus += d; h.sesi += 1; } else h.istirahat += d;
  }
  return h;
}

/** Satu entri per hari dari `dari` sampai `sampai` (inklusif), termasuk hari kosong. */
export function perHari(sesi: Sesi[], dari: string, sampai: string, now = Date.now()): Hari[] {
  const map = new Map<string, Hari>();
  for (let k = dari, n = 0; k <= sampai && n < 400; k = tambahHari(k, 1), n++) map.set(k, kosong(k));
  for (const s of sesi) {
    const h = map.get(wibKey(s.started_at)); if (!h) continue;
    const d = detik(s, now);
    if (fokus(s)) { h.fokus += d; h.sesi += 1; } else h.istirahat += d;
  }
  return [...map.values()];
}

export type Rentang = 'minggu' | 'bulan';
export const RENTANG: { key: Rentang; label: string }[] = [{ key: 'minggu', label: 'Minggu ini' }, { key: 'bulan', label: 'Bulan ini' }];
export const rentangValid = (v?: string): Rentang => (v === 'bulan' ? 'bulan' : 'minggu');

/** Awal (Senin/tanggal 1) sampai hari ini, dalam kunci tanggal WIB. */
export function hitungRentang(r: Rentang, now = Date.now()): { dari: string; sampai: string; label: string } {
  const sampai = todayKey(now);
  const dari = r === 'bulan' ? awalBulan(sampai) : awalPekan(sampai);
  return { dari, sampai, label: labelRentang(dari, sampai) };
}
/** "1 – 5 Des" · "30 Nov – 5 Des". */
export function labelRentang(dari: string, sampai: string): string {
  const [, m1, d1] = dari.split('-').map(Number); const [, m2, d2] = sampai.split('-').map(Number);
  const bln = (m: number) => MONTHS_ID[m - 1].slice(0, 3);
  return m1 === m2 ? `${d1} – ${d2} ${bln(m2)}` : `${d1} ${bln(m1)} – ${d2} ${bln(m2)}`;
}
/** Batas ISO (UTC) untuk query: awal hari `dari` WIB sampai awal hari setelah `sampai` WIB. */
export const batasIso = (dari: string, sampai: string) => ({ dariIso: awalWibIso(dari), sampaiIso: awalWibIso(tambahHari(sampai, 1)) });

export type Statistik = { rataFokusPerHari: number; totalFokus: number; totalIstirahat: number; jumlahSesi: number; hariAktif: number };
/** Rata-rata fokus dihitung hanya pada hari yang punya fokus (hari libur tidak menarik rata-rata turun). */
export function statistik(hari: Hari[]): Statistik {
  const aktif = hari.filter((h) => h.fokus > 0);
  const totalFokus = hari.reduce((a, h) => a + h.fokus, 0);
  return {
    rataFokusPerHari: aktif.length ? Math.round(totalFokus / aktif.length) : 0, totalFokus,
    totalIstirahat: hari.reduce((a, h) => a + h.istirahat, 0), jumlahSesi: hari.reduce((a, h) => a + h.sesi, 0), hariAktif: aktif.length,
  };
}

/** Tahap pekerjaan = bagian judul sebelum " — " ("Modeling — Coconut Tree" → "Modeling"). Null bila judul tak punya pemisah.
 *  Aturan yang sama dipakai database (time_reference) — ubah keduanya bersamaan. */
export function tahapDari(judul?: string | null): string | null {
  const m = /^(.*?)\s+[—–-]\s+.+$/.exec((judul ?? '').trim());
  const t = m?.[1].trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : null;
}

export type RataTahap = { tahap: string; data: number; rata: number };
/** Rata-rata fokus per tugas pada tiap tahap (pribadi, pada rentang sesi yang diberikan), urut sesuai kemunculan pertama. */
export function rataPerTahap(sesi: Sesi[], now = Date.now()): RataTahap[] {
  const perTugas = new Map<string, { tahap: string; sec: number; awal: string }>();
  for (const s of sesi) {
    if (!fokus(s)) continue;
    const tahap = tahapDari(s.task_title); if (!tahap) continue;
    const cur = perTugas.get(s.task_id) ?? { tahap, sec: 0, awal: s.started_at };
    cur.sec += detik(s, now); if (s.started_at < cur.awal) cur.awal = s.started_at;
    perTugas.set(s.task_id, cur);
  }
  const g = new Map<string, { tahap: string; total: number; data: number; awal: string }>();
  for (const v of perTugas.values()) {
    if (v.sec <= 0) continue;
    const k = v.tahap.toLowerCase(); const cur = g.get(k) ?? { tahap: v.tahap, total: 0, data: 0, awal: v.awal };
    cur.total += v.sec; cur.data += 1; if (v.awal < cur.awal) cur.awal = v.awal;
    g.set(k, cur);
  }
  return [...g.values()].sort((a, b) => a.awal.localeCompare(b.awal)).map((x) => ({ tahap: x.tahap, data: x.data, rata: Math.round(x.total / x.data) }));
}

export type BarisRiwayat = { key: string; tanggal: string; task_id: string; judul: string; tahap: string | null; fokus: number; istirahat: number; terakhir: string };
/** Satu baris per (hari, tugas): total fokus & istirahat. Terbaru di atas. */
export function barisRiwayat(sesi: Sesi[], now = Date.now()): BarisRiwayat[] {
  const m = new Map<string, BarisRiwayat>();
  for (const s of sesi) {
    const tanggal = wibKey(s.started_at); const key = `${tanggal}|${s.task_id}`;
    const b = m.get(key) ?? { key, tanggal, task_id: s.task_id, judul: s.task_title ?? 'Tugas', tahap: tahapDari(s.task_title), fokus: 0, istirahat: 0, terakhir: s.started_at };
    if (fokus(s)) b.fokus += detik(s, now); else b.istirahat += detik(s, now);
    if (s.started_at > b.terakhir) b.terakhir = s.started_at;
    m.set(key, b);
  }
  return [...m.values()].sort((a, b) => b.terakhir.localeCompare(a.terakhir));
}

/** Label tanggal pendek: "05 Des". */
export const tanggalPendek = (key: string) => `${key.slice(8, 10)} ${MONTHS_ID[Number(key.slice(5, 7)) - 1].slice(0, 3)}`;

/** CSV untuk Ekspor. Sel yang diawali = + - @ diberi tanda kutip depan agar tidak dijalankan sebagai rumus oleh Excel/Sheets. */
const sel = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function csvSesi(sesi: Sesi[], now = Date.now()): string {
  const rows = [['Tanggal (WIB)', 'Mulai (WIB)', 'Selesai (WIB)', 'Jenis', 'Tugas', 'Project', 'Tahap', 'Durasi (menit)', 'Sumber', 'Catatan']];
  for (const s of [...sesi].sort((a, b) => a.started_at.localeCompare(b.started_at))) {
    rows.push([wibKey(s.started_at), jamMenit(s.started_at), s.ended_at ? jamMenit(s.ended_at) : 'berjalan', s.kind === 'focus' ? 'Fokus' : 'Istirahat',
      s.task_title ?? '', s.project_name ?? '', tahapDari(s.task_title) ?? '', String(Math.round(detik(s, now) / 60)), s.source === 'manual' ? 'Manual' : 'Timer', s.note ?? '']);
  }
  return `﻿${rows.map((r) => r.map(sel).join(',')).join('\r\n')}\r\n`;
}

// ---------- Timer lupa dijeda (migration 0013). Cermin dari _time_sweep() di SQL; dipakai untuk tes & banner. ----------
export const BATAS = { idleMs: 30 * 60_000, tanyaMs: 90 * 60_000, limitMs: 4 * 3600_000, aktifMs: 5 * 60_000, heartbeatMs: 60_000 };
export type SesiBerjalan = { started_at: string; last_seen_at: string; confirmed_at: string };
/** Bila sesi harus ditutup otomatis pada `now`: kapan berakhir & alasannya; null bila masih sah. */
export function potongOtomatis(s: SesiBerjalan, now: number): { ended_at: string; alasan: 'idle' | 'limit' } | null {
  const seen = Date.parse(s.last_seen_at), conf = Date.parse(s.confirmed_at), mulai = Date.parse(s.started_at);
  const idle = now > seen + BATAS.idleMs, lim = now > conf + BATAS.limitMs;
  if (!idle && !lim) return null;
  const idleDulu = idle && (!lim || seen <= conf + BATAS.limitMs);
  const e = idleDulu ? seen : conf + BATAS.limitMs;
  return { ended_at: new Date(Math.max(e, mulai)).toISOString(), alasan: idleDulu ? 'idle' : 'limit' };
}
/** Tampilkan "Masih mengerjakan?" bila sudah lama tanpa konfirmasi aktivitas. */
export const perluTanya = (confirmedAt: string, now: number): boolean => now - Date.parse(confirmedAt) > BATAS.tanyaMs;

// ---------- Blok hitung-mundur halaman Fokus (0016) ----------
export type JenisBlok = 'focus' | 'break' | 'long';
/** Lama blok bawaan (detik): fokus 25 · istirahat 5 · istirahat panjang 15. Setelah SIKLUS sesi fokus, saran berikutnya istirahat panjang. */
export const DURASI_BLOK: Record<JenisBlok, number> = { focus: 25 * 60, break: 5 * 60, long: 15 * 60 };
export const SIKLUS = 3;
/** Target fokus harian pada kartu "Target hari ini" (4 jam). Hanya penanda kemajuan, tidak ada sanksi bila tak tercapai. */
export const TARGET_HARIAN_DETIK = 4 * 3600;
export const blokValid = (v?: string): JenisBlok => (v === 'break' || v === 'long' ? v : 'focus');
/** Jenis blok dari sesi yang berjalan (istirahat berdurasi panjang = istirahat panjang). */
export const jenisBlok = (kind: Jenis, planned?: number | null): JenisBlok =>
  kind === 'focus' ? 'focus' : (planned ?? 0) >= DURASI_BLOK.long ? 'long' : 'break';

/** Sisa blok fokus bila sesi terakhir dijeda di tugas yang sama (maks. 2 jam lalu): dipakai saat "Lanjutkan". Null = mulai blok penuh. */
export function sisaBlok(terakhir: Pick<Sesi, 'task_id' | 'kind' | 'started_at' | 'ended_at' | 'end_reason' | 'planned_seconds'> | null | undefined, taskId: string, now = Date.now()): number | null {
  if (!terakhir || !terakhir.ended_at || terakhir.task_id !== taskId || terakhir.kind !== 'focus' || terakhir.end_reason !== 'pause') return null;
  if (now - Date.parse(terakhir.ended_at) > 2 * 3600_000) return null;
  const sisa = (terakhir.planned_seconds ?? DURASI_BLOK.focus) - detik(terakhir, now);
  return sisa >= 60 ? sisa : null;
}
/** Jumlah blok fokus yang selesai hari ini (sesi yang ditutup karena istirahat/selesai; jeda belum dihitung karena blok bisa berlanjut). */
export const blokSelesai = (sesiHariIni: Sesi[]): number => sesiHariIni.filter((s) => s.kind === 'focus' && s.source !== 'manual' && s.ended_at && ['break', 'stop'].includes(s.end_reason ?? '')).length;
