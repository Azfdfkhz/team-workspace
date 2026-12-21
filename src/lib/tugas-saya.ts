// Logika murni untuk tampilan Phase 03 (Tugas Saya, Semua Tugas, Detail Tugas). Tanpa database, supaya mudah dites.
import { DAYS_ID, MONTHS_ID, todayKey, wibKey } from './datetime';
import { aktif, type Tugas } from './tugas';

const WIB_MS = 7 * 3600 * 1000;
const HARI3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const dayNum = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 864e5);
const wib = (iso: string | number) => new Date(new Date(iso).getTime() + WIB_MS);
const jamMenit = (iso: string) => { const d = wib(iso); return `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const bln3 = (i: number) => MONTHS_ID[i].slice(0, 3);
/** Indeks hari WIB dengan Senin = 0 … Minggu = 6. */
const idxSenin = (d: number) => (d + 6) % 7;

/* ── Kalimat ─────────────────────────────────────────── */
const ANGKA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
/** Angka dalam kata untuk bilangan kecil (0–20); selebihnya tetap angka. */
export function terbilang(n: number): string {
  if (n >= 0 && n <= 11) return ANGKA[n];
  if (n >= 12 && n <= 19) return `${ANGKA[n - 10]} belas`;
  if (n === 20) return 'dua puluh';
  return String(n);
}
export const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ── Tab status (Tugas Saya) ─────────────────────────── */
export type StatusTab = 'semua' | 'todo' | 'dikerjakan' | 'direview' | 'revisi' | 'selesai';
export const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: 'semua', label: 'Semua' }, { key: 'todo', label: 'To do' }, { key: 'dikerjakan', label: 'Dikerjakan' },
  { key: 'direview', label: 'Direview' }, { key: 'revisi', label: 'Revisi' }, { key: 'selesai', label: 'Selesai' },
];
/** Membaca ?status=…; tautan lama ?tab=selesai tetap dihormati, tab waktu lama jatuh ke "semua". */
export function statusTabValid(status?: string, tabLama?: string): StatusTab {
  const k = STATUS_TABS.find((t) => t.key === status)?.key;
  if (k) return k;
  return tabLama === 'selesai' ? 'selesai' : 'semua';
}
export function cocokTab(t: Tugas, tab: StatusTab): boolean {
  switch (tab) {
    case 'semua': return aktif(t);
    case 'todo': return t.status === 'todo' || t.status === 'not_started';
    case 'dikerjakan': return t.status === 'in_progress';
    case 'direview': return t.status === 'in_review';
    case 'revisi': return t.status === 'revision';
    case 'selesai': return t.status === 'completed';
  }
}
export const hitungTab = (semua: Tugas[]): Record<StatusTab, number> =>
  Object.fromEntries(STATUS_TABS.map((t) => [t.key, semua.filter((x) => cocokTab(x, t.key)).length])) as Record<StatusTab, number>;

/* ── Pengelompokan menurut waktu ─────────────────────── */
export type Kelompok = { judul: string; items: Tugas[] };
const urut = (a: Tugas, b: Tugas) => (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999');
/** Perlu revisi · Hari ini (termasuk yang terlambat) · Minggu ini · Nanti. Kelompok kosong dibuang. Tab "Selesai" = satu kelompok. */
export function kelompokWaktu(items: Tugas[], tab: StatusTab, now = Date.now()): Kelompok[] {
  if (tab === 'selesai') return items.length ? [{ judul: 'Selesai', items: [...items].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '')) }] : [];
  const hariIni = dayNum(todayKey(now));
  const akhirPekan = hariIni + (6 - idxSenin(wib(now).getUTCDay()));
  const k = { revisi: [] as Tugas[], hariIni: [] as Tugas[], pekan: [] as Tugas[], nanti: [] as Tugas[] };
  for (const t of [...items].sort(urut)) {
    const d = t.due_at ? dayNum(wibKey(t.due_at)) : null;
    if (t.status === 'revision') k.revisi.push(t);
    else if (d === null || d > akhirPekan) k.nanti.push(t);
    else if (d <= hariIni) k.hariIni.push(t);
    else k.pekan.push(t);
  }
  return ([['Perlu revisi', k.revisi], ['Hari ini', k.hariIni], ['Minggu ini', k.pekan], ['Nanti', k.nanti]] as [string, Tugas[]][])
    .filter(([, i]) => i.length).map(([judul, i]) => ({ judul, items: i }));
}

/* ── Ringkasan satu kalimat ──────────────────────────── */
export function ringkasanTugasSaya(semua: Tugas[], now = Date.now()): string {
  const a = semua.filter(aktif);
  if (!a.length) return 'Tidak ada tugas aktif. Nikmati harinya.';
  const hariIni = dayNum(todayKey(now));
  const revisi = a.filter((t) => t.status === 'revision').length;
  const jatuhTempo = a.filter((t) => t.due_at && dayNum(wibKey(t.due_at)) <= hariIni).length;
  const bagian = [revisi && `${terbilang(revisi)} butuh revisi`, jatuhTempo && `${terbilang(jatuhTempo)} jatuh tempo hari ini`].filter(Boolean) as string[];
  return `${kapital(terbilang(a.length))} tugas aktif.${bagian.length ? ` ${kapital(bagian.join(', '))}.` : ''}`;
}

/* ── Beban pekan ini ─────────────────────────────────── */
export type Beban = { label: string[]; jumlah: number[]; hariIni: number; ringkasan: string };
const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export function bebanPekan(semua: Tugas[], now = Date.now()): Beban {
  const hariIni = dayNum(todayKey(now));
  const idx = idxSenin(wib(now).getUTCDay());
  const awal = hariIni - idx;
  const jumlah = [0, 0, 0, 0, 0, 0, 0];
  for (const t of semua.filter(aktif)) {
    if (!t.due_at) continue;
    const i = dayNum(wibKey(t.due_at)) - awal;
    if (i >= 0 && i <= 6) jumlah[i]++;
  }
  const puncak = Math.max(...jumlah);
  let ringkasan = 'Tidak ada tenggat pekan ini.';
  if (puncak > 0) {
    const ip = jumlah.indexOf(puncak);
    ringkasan = `${NAMA_HARI[ip]} paling padat dengan ${puncak} tenggat.`;
    // Saran hanya bila ada hari kerja yang jelas lebih longgar dan belum lewat.
    const kandidat = jumlah.map((n, i) => ({ n, i })).filter(({ n, i }) => i > idx && i <= 4 && i !== ip && n < puncak - 1);
    if (puncak >= 3 && kandidat.length) ringkasan += ` Pertimbangkan memindahkan satu tugas ke ${NAMA_HARI[kandidat.sort((a, b) => a.n - b.n || a.i - b.i)[0].i]}.`;
  }
  return { label: HARI3.slice(1).concat(HARI3[0]), jumlah, hariIni: idx, ringkasan };
}

export type PerProject = { id: string; nama: string; total: number; selesai: number };
export function perProject(semua: Tugas[]): PerProject[] {
  const m = new Map<string, PerProject>();
  for (const t of semua) {
    if (!t.project_id) continue;
    const p = m.get(t.project_id) ?? { id: t.project_id, nama: t.project_name ?? 'Project', total: 0, selesai: 0 };
    p.total++; if (t.status === 'completed') p.selesai++; m.set(t.project_id, p);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama));
}

/* ── Format tanggal ──────────────────────────────────── */
/** Teks tanggal untuk baris/kartu. Hari ini → jam (baris) atau "Hari ini, 17.30" (kartu); kemarin → "Kemarin"; selain itu "Kam, 24 Des". */
export function tanggalBaris(iso: string, opsi: { gayaKartu?: boolean; now?: number } = {}): string {
  const now = opsi.now ?? Date.now();
  const diff = dayNum(wibKey(iso)) - dayNum(todayKey(now));
  if (diff === 0) return opsi.gayaKartu ? `Hari ini, ${jamMenit(iso)}` : jamMenit(iso);
  if (diff === -1) return 'Kemarin';
  const d = wib(iso);
  return `${HARI3[d.getUTCDay()]}, ${d.getUTCDate()} ${bln3(d.getUTCMonth())}`;
}
/** "Kamis, 24 Des · 16.00" */
export function tenggatPanjang(iso: string): string {
  const d = wib(iso);
  return `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${bln3(d.getUTCMonth())} · ${jamMenit(iso)}`;
}
/** "12 Desember 2026" */
export function tanggalPanjang(iso: string): string {
  const d = wib(iso);
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** "Senin, 21 Desember 2026" */
export function hariLengkap(now = Date.now()): string {
  const d = wib(now);
  return `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
