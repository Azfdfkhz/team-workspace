// Hitungan tanggal untuk halaman Kalender. Semua tanggal berupa kunci WIB "YYYY-MM-DD" (tanpa jam).
import { MONTHS_ID } from './datetime';

export type Tampilan = 'bulan' | 'pekan' | 'agenda';
export const TAMPILAN: { key: Tampilan; label: string }[] = [{ key: 'bulan', label: 'Bulan' }, { key: 'pekan', label: 'Pekan' }, { key: 'agenda', label: 'Agenda' }];
export const tampilanValid = (v?: string): Tampilan => TAMPILAN.find((t) => t.key === v)?.key ?? 'bulan';

const MS = 864e5;
const dua = (n: number) => String(n).padStart(2, '0');
/** Kunci tanggal valid? Kalau tidak, pakai `cadangan` (hari ini). */
export const keyValid = (k: string | undefined, cadangan: string) => (k && /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(Date.parse(`${k}T00:00:00Z`)) ? k : cadangan);
export const tambahHari = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * MS).toISOString().slice(0, 10);
/** Senin dari minggu yang memuat `key`. */
export const awalPekan = (key: string) => tambahHari(key, -((new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7));
export const awalBulan = (key: string) => `${key.slice(0, 7)}-01`;
/** Tanggal 1 pada bulan yang berjarak `n` bulan dari `key`. */
export const geserBulan = (key: string, n: number) => { const [y, m] = key.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${dua(d.getUTCMonth() + 1)}-01`; };
export const namaBulan = (key: string) => `${MONTHS_ID[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
/** Kisi bulan: daftar minggu (Senin–Minggu), tiap minggu 7 kunci tanggal. */
export function kisiBulan(key: string): string[][] {
  const [y, m] = key.split('-').map(Number);
  const mulai = awalPekan(`${y}-${dua(m)}-01`);
  const akhir = tambahHari(awalPekan(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)), 6);
  const minggu: string[][] = [];
  for (let s = mulai; s <= akhir; s = tambahHari(s, 7)) minggu.push(Array.from({ length: 7 }, (_, i) => tambahHari(s, i)));
  return minggu;
}
/** Awal hari WIB sebagai ISO (untuk filter database). */
export const awalWibIso = (key: string) => new Date(`${key}T00:00:00+07:00`).toISOString();