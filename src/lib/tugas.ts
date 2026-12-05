// Aturan pengelompokan tugas untuk halaman "Tugas Saya". Fungsi murni (tanpa database) supaya mudah dites.
import { DAYS_ID, MONTHS_ID, todayKey, wibKey } from './datetime';

export type Tab = 'hari-ini' | 'minggu-ini' | 'nanti' | 'semua' | 'selesai';
export const TABS: { key: Tab; label: string }[] = [
  { key: 'hari-ini', label: 'Hari ini' }, { key: 'minggu-ini', label: 'Minggu ini' }, { key: 'nanti', label: 'Nanti' }, { key: 'semua', label: 'Semua aktif' }, { key: 'selesai', label: 'Selesai' },
];
export const tabValid = (v?: string): Tab => (TABS.find((t) => t.key === v)?.key ?? 'hari-ini');

export type Tugas = { id: string; title: string; status: string; due_at: string | null; project_id: string | null; project_name: string | null; updated_at?: string | null;
  priority?: string | null; cek_done?: number; cek_total?: number; pic?: string[];
  /** Detik fokus tercatat (hanya Tugas Saya; kosong = jangan tampilkan). */ waktu?: number };
export type Bagian = { judul: string; items: Tugas[] };

const SELESAI = ['completed', 'cancelled'];
export const aktif = (t: Tugas) => !SELESAI.includes(t.status);
const hari = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 864e5);
/** Selisih hari (WIB) antara deadline dan hari ini; null bila tidak ada deadline. */
const selisih = (t: Tugas, now: number) => (t.due_at ? hari(wibKey(t.due_at)) - hari(todayKey(now)) : null);
const urut = (a: Tugas, b: Tugas) => (a.status === 'revision' ? 0 : 1) - (b.status === 'revision' ? 0 : 1)
  || (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999');

/** Awal minggu (Senin) dari hari ini, dalam hitungan hari WIB. */
const awalMinggu = (now: number) => { const h = hari(todayKey(now)); return h - ((h + 3) % 7); };   // 1 Jan 1970 = Kamis

export function bagiTugas(semua: Tugas[], tab: Tab, now = Date.now()): Bagian[] {
  const a = semua.filter(aktif);
  if (tab === 'selesai') return [{ judul: 'Selesai', items: semua.filter((t) => !aktif(t)).sort((x, y) => (y.updated_at ?? '').localeCompare(x.updated_at ?? '')) }];
  if (tab === 'semua') return [{ judul: 'Semua tugas aktif', items: [...a].sort(urut) }];
  if (tab === 'minggu-ini') {
    const m = awalMinggu(now);
    return [{ judul: 'Minggu ini', items: a.filter((t) => { const d = t.due_at ? hari(wibKey(t.due_at)) : null; return d !== null && d >= m && d <= m + 6; }).sort(urut) }];
  }
  if (tab === 'nanti') {
    const m = awalMinggu(now);
    return [{ judul: 'Nanti', items: a.filter((t) => { const d = t.due_at ? hari(wibKey(t.due_at)) : null; return d === null || d > m + 6; }).sort(urut) }];
  }
  // hari-ini: yang harus ditangani sekarang + yang segera (≤ 3 hari ke depan)
  const sekarang = a.filter((t) => t.status === 'revision' || (selisih(t, now) ?? 1) <= 0).sort(urut);
  const segera = a.filter((t) => !sekarang.includes(t) && (selisih(t, now) ?? 99) <= 3).sort(urut);
  return [{ judul: 'Perlu tindakan sekarang', items: sekarang }, { judul: 'Segera', items: segera }].filter((b) => b.items.length);
}

/** Label hari singkat untuk kartu papan: "Hari ini" · "Besok" · "Kemarin" · "Rabu" · "9 Des". */
export function dueDay(iso: string, now = Date.now()): string {
  const diff = hari(wibKey(iso)) - hari(todayKey(now));
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  if (diff === -1) return 'Kemarin';
  const d = new Date(Date.parse(`${wibKey(iso)}T00:00:00Z`));
  if (Math.abs(diff) < 7) return DAYS_ID[d.getUTCDay()];
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()].slice(0, 3)}`;
}

export type Ringkasan = { aktif: number; telat: number; revisi: number; review: number };
/** Angka ringkas di atas "Tugas Saya": tugas aktif, terlambat, perlu revisi, menunggu review. */
export function ringkas(semua: Tugas[], now = Date.now()): Ringkasan {
  const a = semua.filter(aktif);
  return {
    aktif: a.length,
    telat: a.filter((t) => t.due_at && new Date(t.due_at).getTime() < now).length,
    revisi: a.filter((t) => t.status === 'revision').length,
    review: a.filter((t) => t.status === 'in_review').length,
  };
}
