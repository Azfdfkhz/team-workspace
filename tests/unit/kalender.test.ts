import { describe, it, expect } from 'vitest';
import { kisiBulan, awalPekan, geserBulan, tambahHari, keyValid, namaBulan, awalWibIso } from '../../src/lib/kalender';
import { bagiTugas, dueDay, ringkas, tabValid, type Tugas } from '../../src/lib/tugas';

describe('kalender', () => {
  it('Nov 2026 dimulai Minggu -> kisi 6 minggu, Senin 26 Okt s/d Minggu 6 Des', () => {
    const k = kisiBulan('2026-11-15');
    expect(k.length).toBe(6); expect(k[0][0]).toBe('2026-10-26'); expect(k[5][6]).toBe('2026-12-06');
    expect(k.every((w) => w.length === 7)).toBe(true);
  });
  it('Feb 2027 (mulai Senin, 28 hari) -> tepat 4 minggu', () => expect(kisiBulan('2027-02-10').length).toBe(4));
  it('awalPekan: Minggu & Senin', () => { expect(awalPekan('2026-11-29')).toBe('2026-11-23'); expect(awalPekan('2026-11-30')).toBe('2026-11-30'); });
  it('geserBulan lintas tahun & tambahHari', () => { expect(geserBulan('2026-12-20', 1)).toBe('2027-01-01'); expect(geserBulan('2026-01-31', -1)).toBe('2025-12-01'); expect(tambahHari('2026-12-31', 1)).toBe('2027-01-01'); });
  it('keyValid menolak sampah', () => { expect(keyValid('ngawur', '2026-11-30')).toBe('2026-11-30'); expect(keyValid('2026-12-02', 'x')).toBe('2026-12-02'); });
  it('namaBulan & awalWibIso', () => { expect(namaBulan('2026-11-30')).toBe('November 2026'); expect(awalWibIso('2026-12-01')).toBe('2026-11-30T17:00:00.000Z'); });
});

// "Sekarang" = Senin 30 Nov 2026, 10.00 WIB
const NOW = Date.parse('2026-11-30T10:00:00+07:00');
const T = (id: string, status: string, due: string | null): Tugas => ({ id, title: id, status, due_at: due ? new Date(due + '+07:00').toISOString() : null, project_id: null, project_name: null });
const semua = [
  T('revisi', 'revision', '2026-11-29T17:00'), T('wireframe', 'in_progress', '2026-11-30T17:00'), T('riset', 'todo', '2026-12-01T10:00'),
  T('brief', 'in_review', '2026-12-02T13:00'), T('jauh', 'todo', '2026-12-20T09:00'), T('tanpa', 'todo', null),
  T('akhirpekan', 'todo', '2026-12-06T12:00'), T('selesai', 'completed', '2026-11-20T10:00'),
];
describe('bagiTugas', () => {
  it('Hari ini: perlu tindakan (revisi/hari ini) + segera (<=3 hari)', () => {
    const b = bagiTugas(semua, 'hari-ini', NOW);
    expect(b.map((x) => x.judul)).toEqual(['Perlu tindakan sekarang', 'Segera']);
    expect(b[0].items.map((t) => t.id)).toEqual(['revisi', 'wireframe']);
    expect(b[1].items.map((t) => t.id)).toEqual(['riset', 'brief']);
  });
  it('Minggu ini: Senin 30 Nov - Minggu 6 Des', () => expect(bagiTugas(semua, 'minggu-ini', NOW)[0].items.map((t) => t.id)).toEqual(['wireframe', 'riset', 'brief', 'akhirpekan']));
  it('Nanti: lewat minggu ini atau tanpa deadline', () => expect(bagiTugas(semua, 'nanti', NOW)[0].items.map((t) => t.id).sort()).toEqual(['jauh', 'tanpa']));
  it('Semua aktif: revisi di atas, lalu urut deadline, tanpa deadline paling akhir', () =>
    expect(bagiTugas(semua, 'semua', NOW)[0].items.map((t) => t.id)).toEqual(['revisi', 'wireframe', 'riset', 'brief', 'akhirpekan', 'jauh', 'tanpa']));
  it('ringkas: aktif, terlambat, revisi, menunggu review', () => expect(ringkas(semua, NOW)).toEqual({ aktif: 7, telat: 1, revisi: 1, review: 1 }));
  it('Selesai', () => expect(bagiTugas(semua, 'selesai', NOW)[0].items.map((t) => t.id)).toEqual(['selesai']));
  it('tabValid & dueDay', () => {
    expect(tabValid('ngawur')).toBe('hari-ini'); expect(tabValid('nanti')).toBe('nanti'); expect(tabValid('semua')).toBe('semua');
    expect([ '2026-11-30T10:00', '2026-12-01T10:00', '2026-11-29T10:00', '2026-12-02T10:00', '2026-12-20T10:00' ].map((d) => dueDay(new Date(d + '+07:00').toISOString(), NOW))).toEqual(['Hari ini', 'Besok', 'Kemarin', 'Rabu', '20 Des']);
  });
});