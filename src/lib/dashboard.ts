// Logika murni untuk Dashboard "bento tenang" (Phase 02). Tanpa database, supaya mudah dites.
import { wibKey } from './datetime';
import { awalPekan, tambahHari } from './kalender';

export type TugasDash = { id: string; status: string; due_at: string | null; project_id: string | null; project_name?: string | null };
const SELESAI = ['completed', 'cancelled'];
const HARI3 = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** Tujuh hari pekan ini (Senin–Minggu, WIB) lengkap dengan jumlah tugas aktif yang jatuh tempo di hari itu. */
export function pekanIni(tugas: TugasDash[], hariIni: string) {
  const senin = awalPekan(hariIni);
  return HARI3.map((label, i) => {
    const key = tambahHari(senin, i);
    const jumlah = tugas.filter((t) => t.due_at && !SELESAI.includes(t.status) && wibKey(t.due_at) === key).length;
    return { key, label, tanggal: Number(key.slice(8, 10)), jumlah, hariIni: key === hariIni };
  });
}

/** Tugas aktif yang jatuh tempo hari ini atau sudah terlambat, yang paling lama terlambat di atas. */
export function tugasHariIni<T extends TugasDash>(tugas: T[], hariIni: string): T[] {
  return tugas
    .filter((t) => t.due_at && !SELESAI.includes(t.status) && wibKey(t.due_at) <= hariIni)
    .sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));
}

export type KemajuanProject = { id: string; nama: string; total: number; selesai: number; aktif: number; terlambat: number; persen: number; tenggatTerdekat: string | null };
/** Kemajuan per project = tugas selesai / semua tugas (yang dibatalkan tidak dihitung). Diurut dari yang paling banyak tugas aktif. */
export function kemajuanProject(tugas: TugasDash[], now = Date.now(), batas = 3): KemajuanProject[] {
  const m = new Map<string, KemajuanProject>();
  for (const t of tugas) {
    if (!t.project_id || t.status === 'cancelled') continue;
    const p = m.get(t.project_id) ?? { id: t.project_id, nama: t.project_name ?? 'Project', total: 0, selesai: 0, aktif: 0, terlambat: 0, persen: 0, tenggatTerdekat: null };
    p.total++;
    if (t.status === 'completed') p.selesai++;
    else {
      p.aktif++;
      if (t.due_at) {
        if (Date.parse(t.due_at) < now) p.terlambat++;
        else if (!p.tenggatTerdekat || t.due_at < p.tenggatTerdekat) p.tenggatTerdekat = t.due_at;
      }
    }
    m.set(t.project_id, p);
  }
  return [...m.values()].filter((p) => p.aktif > 0)
    .map((p) => ({ ...p, persen: Math.round((p.selesai / p.total) * 100) }))
    .sort((a, b) => b.aktif - a.aktif || a.nama.localeCompare(b.nama)).slice(0, batas);
}

/** Jam dengan satu desimal koma: 16200 detik → "4,5". */
export const jamDesimal = (detik: number) => (Math.round((detik / 3600) * 10) / 10).toString().replace('.', ',');
