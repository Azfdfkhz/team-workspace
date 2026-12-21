import { describe, it, expect } from 'vitest';
import { bebanPekan, cocokTab, hitungTab, hariLengkap, kelompokWaktu, perProject, ringkasanTugasSaya, statusTabValid, tanggalBaris, tanggalPanjang, tenggatPanjang, terbilang } from '../../src/lib/tugas-saya';
import type { Tugas } from '../../src/lib/tugas';

// "Sekarang" = Senin 21 Des 2026, 10.00 WIB
const NOW = Date.parse('2026-12-21T10:00:00+07:00');
const T = (id: string, status: string, due: string | null, project: string | null = null): Tugas => ({
  id, title: id, status, due_at: due ? new Date(`${due}+07:00`).toISOString() : null, project_id: project, project_name: project });
const semua = [
  T('revisi', 'revision', '2026-12-20T17:00', 'A'), T('brief', 'in_progress', '2026-12-21T16:00', 'A'), T('sheet', 'in_progress', '2026-12-21T17:30', 'B'),
  T('story', 'in_review', '2026-12-23T10:00', 'B'), T('copy', 'todo', '2026-12-24T12:00', 'A'), T('riset', 'not_started', '2026-12-25T12:00', 'A'),
  T('jadwal', 'todo', '2026-12-25T15:00', 'B'), T('nanti', 'todo', '2027-01-05T09:00', 'A'), T('tanpa', 'todo', null), T('beres', 'completed', '2026-12-21T09:00', 'B'),
];

describe('terbilang', () => {
  it('kata untuk bilangan kecil, angka untuk selebihnya', () => { expect(terbilang(0)).toBe('nol'); expect(terbilang(2)).toBe('dua'); expect(terbilang(12)).toBe('dua belas'); expect(terbilang(20)).toBe('dua puluh'); expect(terbilang(34)).toBe('34'); });
});
describe('tab status', () => {
  it('statusTabValid: nilai baru, tautan lama, sampah', () => {
    expect(statusTabValid('revisi')).toBe('revisi'); expect(statusTabValid(undefined, 'selesai')).toBe('selesai');
    expect(statusTabValid(undefined, 'minggu-ini')).toBe('semua'); expect(statusTabValid('ngawur')).toBe('semua');
  });
  it('Semua = tugas aktif saja; Selesai terpisah', () => {
    expect(cocokTab(semua[9], 'semua')).toBe(false); expect(cocokTab(semua[9], 'selesai')).toBe(true);
    const h = hitungTab(semua);
    expect(h).toEqual({ semua: 9, todo: 5, dikerjakan: 2, direview: 1, revisi: 1, selesai: 1 });
  });
});
describe('kelompokWaktu', () => {
  const aktifSemua = semua.filter((t) => t.status !== 'completed');
  const k = kelompokWaktu(aktifSemua, 'semua', NOW);
  it('urutan dan isi kelompok', () => {
    expect(k.map((x) => x.judul)).toEqual(['Perlu revisi', 'Hari ini', 'Minggu ini', 'Nanti']);
    expect(k[0].items.map((t) => t.id)).toEqual(['revisi']);
    expect(k[1].items.map((t) => t.id)).toEqual(['brief', 'sheet']);
    expect(k[2].items.map((t) => t.id)).toEqual(['story', 'copy', 'riset', 'jadwal']);
    expect(k[3].items.map((t) => t.id).sort()).toEqual(['nanti', 'tanpa']);
  });
  it('terlambat (bukan revisi) masuk Hari ini; kelompok kosong dibuang', () => {
    const b = kelompokWaktu([T('lewat', 'todo', '2026-12-18T10:00')], 'semua', NOW);
    expect(b.map((x) => x.judul)).toEqual(['Hari ini']);
  });
  it('tab Selesai = satu kelompok, kosong = tanpa kelompok', () => {
    expect(kelompokWaktu([semua[9]], 'selesai', NOW).map((x) => x.judul)).toEqual(['Selesai']);
    expect(kelompokWaktu([], 'selesai', NOW)).toEqual([]);
  });
});
describe('ringkasanTugasSaya', () => {
  it('kalimat dengan bilangan dalam kata', () => expect(ringkasanTugasSaya(semua, NOW)).toBe('Sembilan tugas aktif. Satu butuh revisi, tiga jatuh tempo hari ini.'));
  it('kosong', () => expect(ringkasanTugasSaya([], NOW)).toBe('Tidak ada tugas aktif. Nikmati harinya.'));
  it('tanpa revisi/jatuh tempo → hanya jumlah', () => expect(ringkasanTugasSaya([T('x', 'todo', '2026-12-30T10:00')], NOW)).toBe('Satu tugas aktif.'));
});
describe('bebanPekan', () => {
  it('menghitung tenggat per hari (Senin–Minggu) dan menandai hari ini', () => {
    const b = bebanPekan(semua, NOW);
    expect(b.jumlah).toEqual([2, 0, 1, 1, 2, 0, 0].map((n, i) => (i === 0 ? 2 : n)));   // Sen: brief+sheet (revisi Minggu lalu tak dihitung)
    expect(b.hariIni).toBe(0); expect(b.label[0]).toBe('Sen'); expect(b.label[6]).toBe('Min');
  });
  it('ringkasan menyebut hari terpadat; saran hanya bila puncak ≥ 3 dan ada hari longgar', () => {
    const padat = [T('a', 'todo', '2026-12-24T10:00'), T('b', 'todo', '2026-12-24T11:00'), T('c', 'todo', '2026-12-24T12:00'), T('d', 'todo', '2026-12-24T13:00')];
    expect(bebanPekan(padat, NOW).ringkasan).toBe('Kamis paling padat dengan 4 tenggat. Pertimbangkan memindahkan satu tugas ke Selasa.');
    expect(bebanPekan([], NOW).ringkasan).toBe('Tidak ada tenggat pekan ini.');
    expect(bebanPekan(semua, NOW).ringkasan).not.toMatch(/Pertimbangkan/);
  });
});
describe('perProject', () => {
  it('total dan selesai per project, tanpa project diabaikan', () => {
    expect(perProject(semua)).toEqual([{ id: 'A', nama: 'A', total: 5, selesai: 0 }, { id: 'B', nama: 'B', total: 4, selesai: 1 }]);
  });
});
describe('format tanggal', () => {
  it('tanggalBaris', () => {
    expect(tanggalBaris('2026-12-21T16:00:00+07:00', { now: NOW })).toBe('16.00');
    expect(tanggalBaris('2026-12-21T17:30:00+07:00', { now: NOW, gayaKartu: true })).toBe('Hari ini, 17.30');
    expect(tanggalBaris('2026-12-20T17:00:00+07:00', { now: NOW })).toBe('Kemarin');
    expect(tanggalBaris('2026-12-24T12:00:00+07:00', { now: NOW })).toBe('Kam, 24 Des');
  });
  it('tenggatPanjang, tanggalPanjang, hariLengkap', () => {
    expect(tenggatPanjang('2026-12-24T16:00:00+07:00')).toBe('Kamis, 24 Des · 16.00');
    expect(tanggalPanjang('2026-12-12T08:00:00+07:00')).toBe('12 Desember 2026');
    expect(hariLengkap(NOW)).toBe('Senin, 21 Desember 2026');
  });
});
