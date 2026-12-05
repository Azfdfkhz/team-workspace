/** Input <input type="datetime-local"> tidak membawa zona waktu. Server (mis. Vercel) berjalan di UTC, jadi
 *  `new Date('2026-12-01T09:00')` bergeser 7 jam. Aplikasi memakai Asia/Jakarta (WIB, UTC+7, tanpa DST) —
 *  sama dengan Calendar — maka nilai input selalu ditafsirkan sebagai WIB. */
const WIB_MS = 7 * 3600 * 1000;
export function inputToIso(v?: string | null): string | null {
  const s = (v ?? '').trim(); if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) return null;
  const d = new Date(`${s.length === 16 ? `${s}:00` : s}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
export function isoToInput(iso?: string | null): string {
  if (!iso) return '';
  const t = new Date(iso).getTime(); if (Number.isNaN(t)) return '';
  return new Date(t + WIB_MS).toISOString().slice(0, 16);
}

/* ── Label tampilan (selalu WIB) ───────────────────────── */
export const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const wib = (t: number) => new Date(t + WIB_MS);
/** Kunci tanggal WIB "YYYY-MM-DD" dari ISO. */
export const wibKey = (iso: string | number) => wib(new Date(iso).getTime()).toISOString().slice(0, 10);
export const todayKey = (now = Date.now()) => wibKey(now);
const dayNum = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 864e5);
/** "Hari ini, 17.00" · "Besok, 10.00" · "Kemarin, 17.00" · "Rabu, 13.00" · "9 Des, 09.00" */
export function dueLabel(iso: string, now = Date.now()): string {
  const d = wib(new Date(iso).getTime());
  const time = `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`;
  const diff = dayNum(wibKey(iso)) - dayNum(todayKey(now));
  if (diff === 0) return `Hari ini, ${time}`;
  if (diff === 1) return `Besok, ${time}`;
  if (diff === -1) return `Kemarin, ${time}`;
  if (diff > 1 && diff < 7) return `${DAYS_ID[d.getUTCDay()]}, ${time}`;
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()].slice(0, 3)}, ${time}`;
}
export function greeting(now = Date.now()): string {
  const h = wib(now).getUTCHours();
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
}
