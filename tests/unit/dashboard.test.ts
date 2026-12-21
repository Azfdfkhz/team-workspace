import { describe, expect, it } from 'vitest';
import { jamDesimal, kemajuanProject, pekanIni, tugasHariIni } from '@/lib/dashboard';

const t = (id: string, status: string, due: string | null, project: string | null = null) => ({ id, status, due_at: due, project_id: project, project_name: project ? `P-${project}` : null });

describe('pekanIni', () => {
  it('tujuh hari Senin–Minggu dan menandai hari ini', () => {
    const p = pekanIni([t('a', 'todo', '2026-12-23T03:00:00Z'), t('b', 'completed', '2026-12-23T03:00:00Z')], '2026-12-21');
    expect(p.map((d) => d.label)).toEqual(['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']);
    expect(p[0]).toMatchObject({ key: '2026-12-21', hariIni: true });
    expect(p[2].jumlah).toBe(1);               // yang selesai tidak dihitung
  });
});
describe('tugasHariIni', () => {
  it('memuat yang hari ini dan terlambat, mengabaikan besok dan selesai', () => {
    const r = tugasHariIni([t('besok', 'todo', '2026-12-22T03:00:00Z'), t('kemarin', 'todo', '2026-12-20T03:00:00Z'), t('ini', 'todo', '2026-12-21T09:00:00Z'), t('done', 'completed', '2026-12-21T03:00:00Z')], '2026-12-21');
    expect(r.map((x) => x.id)).toEqual(['kemarin', 'ini']);
  });
});
describe('kemajuanProject', () => {
  it('menghitung persen, terlambat, dan menyaring project tanpa tugas aktif', () => {
    const now = Date.parse('2026-12-21T05:00:00Z');
    const r = kemajuanProject([t('1', 'completed', null, 'a'), t('2', 'todo', '2026-12-20T03:00:00Z', 'a'), t('3', 'todo', '2026-12-25T03:00:00Z', 'a'), t('4', 'completed', null, 'b'), t('5', 'cancelled', null, 'a')], now);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: 'a', total: 3, selesai: 1, aktif: 2, terlambat: 1, persen: 33, tenggatTerdekat: '2026-12-25T03:00:00Z' });
  });
});
describe('jamDesimal', () => { it('koma desimal', () => { expect(jamDesimal(16200)).toBe('4,5'); expect(jamDesimal(0)).toBe('0'); }); });
