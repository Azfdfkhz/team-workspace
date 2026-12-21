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
/** Libur nasional bertanggal tetap saja; libur yang berpindah tiap tahun belum dicatat. */
const LIBUR: Record<string, string> = { '01-01': 'Tahun Baru', '05-01': 'Hari Buruh', '06-01': 'Hari Lahir Pancasila', '08-17': 'Hari Kemerdekaan', '12-25': 'Hari Natal' };
export const libur = (key: string): string | undefined => LIBUR[key.slice(5)];
/** Nomor pekan ISO-8601. */
export function pekanKe(key: string): number {
  const kamis = tambahHari(awalPekan(key), 3);
  return Math.floor((Date.parse(`${kamis}T00:00:00Z`) - Date.parse(`${kamis.slice(0, 4)}-01-01T00:00:00Z`)) / (7 * MS)) + 1;
}
/** Membagi blok yang bertabrakan ke lajur berdampingan (mulai/selesai dalam menit). */
export function susunLajur<T extends { mulai: number; selesai: number }>(blok: T[]): (T & { lajur: number; dari: number })[] {
  const hasil: (T & { lajur: number; dari: number })[] = [];
  let grup: (T & { lajur: number })[] = []; let ujung: number[] = [];
  const tutup = () => { for (const b of grup) hasil.push({ ...b, dari: ujung.length }); grup = []; ujung = []; };
  for (const b of [...blok].sort((a, z) => a.mulai - z.mulai)) {
    if (grup.length && b.mulai >= Math.max(...ujung)) tutup();
    let i = ujung.findIndex((u) => u <= b.mulai); if (i < 0) i = ujung.length;
    ujung[i] = b.selesai; grup.push({ ...b, lajur: i });
  }
  tutup(); return hasil;
}
