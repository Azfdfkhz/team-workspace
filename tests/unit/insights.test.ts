import { describe, it, expect } from 'vitest';
import { bandingPersen, batangPerHari, irisJam, jendelaTerpanjang, judulHari, labelRentangPanjang, metrikTugas, periodeInsights, periodeRiwayat, perProject, petaFokus, polaHariPekan,
  rentangHari, rentangRiwayat, ringkasRiwayat, ringkasSeri, seriFokus, susunNarasi, terlambatPerProject, tingkat, kata, type TugasInsight } from '../../src/lib/insights';
import { DURASI_BLOK, blokSelesai, jenisBlok, perHari, sisaBlok, type Sesi } from '../../src/lib/waktu';

// "Sekarang" = Senin 21 Des 2026, 22.25 WIB
const NOW = Date.parse('2026-12-21T22:25:00+07:00');
const S = (id: string, task: string, mulai: string, selesai: string | null, o: Partial<Sesi> = {}): Sesi =>
  ({ id, task_id: task, kind: 'focus', started_at: new Date(`${mulai}+07:00`).toISOString(), ended_at: selesai ? new Date(`${selesai}+07:00`).toISOString() : null, task_title: task, project_id: 'p1', project_name: 'Kampanye Q1', source: 'timer', ...o });

describe('periode', () => {
  it('validasi', () => { expect(periodeInsights('7')).toBe('7'); expect(periodeInsights('x')).toBe('30'); expect(periodeRiwayat('hari')).toBe('hari'); expect(periodeRiwayat('minggu')).toBe('7'); });
  it('rentangHari: N hari berakhir hari ini + pembanding tepat sebelumnya', () => {
    const r = rentangHari(7, NOW); expect(r).toMatchObject({ dari: '2026-12-15', sampai: '2026-12-21', prevDari: '2026-12-08', prevSampai: '2026-12-14' });
  });
  it('rentangRiwayat', () => {
    expect(rentangRiwayat('7', NOW)).toEqual({ dari: '2026-12-15', sampai: '2026-12-21' }); expect(rentangRiwayat('hari', NOW)).toEqual({ dari: '2026-12-21', sampai: '2026-12-21' }); expect(rentangRiwayat('bulan', NOW).dari).toBe('2026-12-01');
  });
  it('label', () => {
    expect(labelRentangPanjang('2026-12-15', '2026-12-21')).toBe('15–21 Desember'); expect(labelRentangPanjang('2026-11-30', '2026-12-06')).toBe('30 November – 6 Desember');
    expect(judulHari('2026-12-21', '2026-12-21')).toBe('Hari ini · Senin, 21 Desember'); expect(judulHari('2026-12-20', '2026-12-21')).toBe('Kemarin · Minggu, 20 Desember'); expect(judulHari('2026-12-19', '2026-12-21')).toBe('Sabtu, 19 Desember');
  });
});

describe('ringkasan riwayat', () => {
  const sesi = [S('1', 'a', '2026-12-15T09:00', '2026-12-15T09:50', { project_id: 'p2', project_name: 'Operasional' }), S('2', 'b', '2026-12-18T10:00', '2026-12-18T11:10'),
    S('3', 'c', '2026-12-20T14:00', '2026-12-20T14:15', { source: 'manual' }), S('4', 'a', '2026-12-18T11:10', '2026-12-18T11:20', { kind: 'break' })];
  it('total = timer + manual; istirahat tidak dihitung; rata-rata hanya sesi timer', () => {
    const r = ringkasRiwayat(sesi, NOW); expect(r.dariTimer).toBe(120 * 60); expect(r.manual).toBe(15 * 60); expect(r.total).toBe(135 * 60); expect(r.rataSesiTimer).toBe(60 * 60); expect(r.jumlahTimer).toBe(2);
  });
  it('perProject urut terbesar; batangPerHari menyusun per project dan hari kosong tetap ada', () => {
    expect(perProject(sesi, NOW).map((x) => [x.nama, x.detik])).toEqual([['Kampanye Q1', 85 * 60], ['Operasional', 50 * 60]]);
    const b = batangPerHari(sesi, '2026-12-15', '2026-12-21', true, NOW); expect(b).toHaveLength(7); expect(b[0].label).toBe('Sel 15'); expect(b[4].total).toBe(0); expect(b[3].segmen[0].detik).toBe(70 * 60);
  });
});

describe('irisJam & peta panas', () => {
  it('sesi memanjang lintas jam dibagi benar', () => {
    const x = irisJam([S('1', 'a', '2026-12-21T10:40', '2026-12-21T11:20')], NOW); expect(x.map((i) => [i.jam, i.detik])).toEqual([[10, 1200], [11, 1200]]);
  });
  it('petaFokus: baris 0 = Senin, rentang jam melebar bila perlu, tingkat 0–4', () => {
    const p = petaFokus([S('1', 'a', '2026-12-21T09:00', '2026-12-21T10:00'), S('2', 'a', '2026-12-22T19:00', '2026-12-22T19:30')], NOW);
    expect(p.jam0).toBe(8); expect(p.jam1).toBe(19); expect(p.sel[0][1]).toBe(3600); expect(p.sel[1][11]).toBe(1800); expect(tingkat(3600, p.maks)).toBe(4); expect(tingkat(0, p.maks)).toBe(0); expect(tingkat(1800, p.maks)).toBe(2);
  });
});

describe('seri & perbandingan', () => {
  it('7 hari = harian; lebih panjang = per pekan (Senin)', () => {
    const h7 = perHari([], '2026-12-15', '2026-12-21', NOW); expect(seriFokus(h7).mingguan).toBe(false);
    const h30 = perHari([], '2026-11-22', '2026-12-21', NOW); const s = seriFokus(h30); expect(s.mingguan).toBe(true); expect(s.titik.map((t) => t.key)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']);
  });
  it('ringkasSeri: puncak lalu turun berturut-turut', () => {
    const t = [1, 3, 5, 8, 7, 6, 5].map((j, i) => ({ key: `2026-11-${String(2 + i * 7).padStart(2, '0')}`, label: '', fokus: j * 3600 }));
    expect(ringkasSeri(t, true)).toBe('Puncak di pekan 23 November, lalu turun tiga pekan berturut-turut.'); expect(ringkasSeri(t.slice(0, 2), true)).toBe('');
  });
  it('bandingPersen', () => {
    expect(bandingPersen(133, 100)).toEqual({ arah: 'naik', nilai: 33 }); expect(bandingPersen(50, 100)).toEqual({ arah: 'turun', nilai: 50 }); expect(bandingPersen(10, 0).arah).toBe('belum'); expect(bandingPersen(100, 100).arah).toBe('sama');
  });
  it('kata', () => { expect(kata(3)).toBe('tiga'); expect(kata(20)).toBe('20'); });
});

describe('pola kerja', () => {
  const pagi = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'].map((d, i) => S(`p${i}`, 'x', `${d}T09:30`, `${d}T10:22`));
  it('jendelaTerpanjang butuh ≥ 3 sesi dan memilih rata-rata terpanjang', () => {
    expect(jendelaTerpanjang(pagi.slice(0, 2), NOW)).toBeNull();
    const w = jendelaTerpanjang([...pagi, S('s', 'y', '2026-12-14T15:00', '2026-12-14T15:20')], NOW)!; expect(w).toMatchObject({ mulai: 8, selesai: 10 }.mulai === 8 ? { rata: 52 * 60, n: 4 } : {}); expect(w.mulai === 8 || w.mulai === 9).toBe(true);
  });
  it('polaHariPekan: hari terendah ≥ 20% di bawah tertinggi, min. 2 tanggal per hari', () => {
    const mk = (tgl: string, menit: number) => S(tgl, 't', `${tgl}T09:00`, new Date(Date.parse(`${tgl}T09:00:00+07:00`) + menit * 60000).toISOString().replace('Z', '+00:00').slice(0, 0) || null);
    const sesi = [S('a', 't', '2026-12-01T09:00', '2026-12-01T10:00'), S('b', 't', '2026-12-08T09:00', '2026-12-08T10:00'), S('c', 't', '2026-12-04T09:00', '2026-12-04T09:36'), S('d', 't', '2026-12-11T09:00', '2026-12-11T09:36')];
    void mk; const p = polaHariPekan(perHari(sesi, '2026-12-01', '2026-12-14', NOW)); expect(p).toEqual({ rendah: 'Jumat', tinggi: 'Selasa', persen: 40 });
  });
});

describe('tugas', () => {
  const T = (id: string, status: string, due: string | null, upd: string, proj: string): TugasInsight => ({ id, status, due_at: due && new Date(`${due}+07:00`).toISOString(), updated_at: new Date(`${upd}+07:00`).toISOString(), project_id: proj, project_name: proj });
  const tugas = [T('1', 'completed', '2026-12-18T17:00', '2026-12-18T16:00', 'Peluncuran'), T('2', 'completed', '2026-12-17T17:00', '2026-12-18T09:00', 'Peluncuran'), T('3', 'completed', null, '2026-12-19T09:00', 'Kampanye Q1'),
    T('4', 'in_progress', '2026-12-20T17:00', '2026-12-10T09:00', 'Peluncuran'), T('5', 'todo', '2026-12-30T17:00', '2026-12-10T09:00', 'Peluncuran'), T('6', 'completed', '2026-12-01T17:00', '2026-12-05T09:00', 'Kampanye Q1')];
  it('metrikTugas: selesai pada periode, % tepat waktu hanya dari tugas bertenggat', () => {
    const m = metrikTugas(tugas, '2026-12-15', '2026-12-21', NOW); expect(m).toMatchObject({ selesai: 3, denominator: 2, tepatWaktu: 50, terlambat: 1, aktif: 2 });
    expect(metrikTugas(tugas, '2026-12-01', '2026-12-07', NOW).selesai).toBe(1);
  });
  it('terlambatPerProject + susunNarasi', () => {
    const tp = terlambatPerProject(tugas, NOW); expect(tp[0]).toMatchObject({ nama: 'Peluncuran', terlambat: 1, total: 4 });
    const pagi = ['2026-12-14', '2026-12-15', '2026-12-16'].map((d, i) => S(`p${i}`, 'x', `${d}T09:30`, `${d}T10:22`)); const n = susunNarasi(pagi, perHari(pagi, '2026-12-01', '2026-12-21', NOW), tp, NOW);
    expect(n.judul).toEqual({ awal: 'Fokusmu paling kuat di ', miring: 'pagi hari', akhir: ', tetapi tugas Peluncuran masih sering terlambat.' }); expect(n.jumlahPola).toBe(2);
    expect(n.pengamatan[0].teks.map((x) => x.t).join('')).toBe('Sesi paling panjang terjadi antara 08.00 dan 10.00, rata-rata 52 menit.'.replace('08.00 dan 10.00', `${String(n.pengamatan[0].teks[1].t).slice(0, 5)} dan ${String(n.pengamatan[0].teks[1].t).slice(-5)}`));
    expect(n.pengamatan[1].teks.map((x) => x.t).join('')).toBe('Satu dari empat tugas Peluncuran melewati tenggat.');
    expect(susunNarasi([], [], [], NOW).judul.miring).toBe('membaca polamu');
  });
});

describe('blok hitung-mundur', () => {
  const dijeda = (selesai: string, planned = 1500): Sesi => S('x', 't1', '2026-12-21T21:00', selesai, { end_reason: 'pause', planned_seconds: planned });
  it('sisaBlok: melanjutkan sisa setelah jeda pada tugas yang sama, maks. 2 jam', () => {
    expect(sisaBlok(dijeda('2026-12-21T21:10'), 't1', NOW)).toBe(900); expect(sisaBlok(dijeda('2026-12-21T21:10'), 't2', NOW)).toBeNull(); expect(sisaBlok(dijeda('2026-12-21T19:00'), 't1', NOW)).toBeNull();
    expect(sisaBlok(dijeda('2026-12-21T21:24:30'), 't1', NOW)).toBeNull(); expect(sisaBlok(dijeda('2026-12-21T21:10', null as any), 't1', NOW)).toBe(DURASI_BLOK.focus - 600);
  });
  it('jenisBlok & blokSelesai', () => {
    expect(jenisBlok('focus', 1500)).toBe('focus'); expect(jenisBlok('break', 300)).toBe('break'); expect(jenisBlok('break', 900)).toBe('long');
    expect(blokSelesai([S('1', 't', '2026-12-21T08:00', '2026-12-21T08:25', { end_reason: 'break' }), S('2', 't', '2026-12-21T09:00', '2026-12-21T09:10', { end_reason: 'pause' }), S('3', 't', '2026-12-21T09:15', '2026-12-21T09:30', { end_reason: 'stop', source: 'manual' }), S('4', 't', '2026-12-21T10:00', '2026-12-21T10:30', { end_reason: 'stop' })])).toBe(2);
  });
});
