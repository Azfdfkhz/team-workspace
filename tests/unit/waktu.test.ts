import { describe, it, expect } from 'vitest';
import { barisRiwayat, batasIso, csvSesi, detik, fokusPerTugas, hitungRentang, jam, jamDigital, jamMenit, labelRentang, perHari, rataPerTahap, rentangValid, ringkasHari, statistik, tahapDari, type Sesi } from '../../src/lib/waktu';

// "Sekarang" = Sabtu 5 Des 2026, 15.30 WIB
const NOW = Date.parse('2026-12-05T15:30:00+07:00');
const S = (id: string, task: string, kind: 'focus' | 'break', mulai: string, selesai: string | null, title = task): Sesi =>
  ({ id, task_id: task, kind, started_at: new Date(`${mulai}+07:00`).toISOString(), ended_at: selesai ? new Date(`${selesai}+07:00`).toISOString() : null, task_title: title });

describe('format waktu', () => {
  it('jam(): menit, jam, nol, di bawah semenit', () => {
    expect(jam(0)).toBe('—'); expect(jam(20)).toBe('< 1 m'); expect(jam(42 * 60)).toBe('42 m'); expect(jam(84 * 60 + 36)).toBe('1 j 25 m');
    expect(jam(3600)).toBe('1 j 00 m'); expect(jam(2 * 3600 + 15 * 60)).toBe('2 j 15 m'); expect(jam(-5)).toBe('—'); expect(jam(Number.NaN)).toBe('—');
  });
  it('jamDigital(): 01:24:36, melewati 24 jam tetap utuh', () => {
    expect(jamDigital(1 * 3600 + 24 * 60 + 36)).toBe('01:24:36'); expect(jamDigital(0)).toBe('00:00:00'); expect(jamDigital(100 * 3600)).toBe('100:00:00'); expect(jamDigital(-3)).toBe('00:00:00');
  });
  it('jamMenit(): WIB', () => expect(jamMenit('2026-12-05T03:06:00Z')).toBe('10.06'));
  it('detik(): sesi berjalan dihitung sampai now, tidak pernah negatif', () => {
    expect(detik(S('a', 't', 'focus', '2026-12-05T15:00', null), NOW)).toBe(1800);
    expect(detik(S('a', 't', 'focus', '2026-12-05T15:00', '2026-12-05T15:10'), NOW)).toBe(600);
    expect(detik(S('a', 't', 'focus', '2026-12-05T16:00', null), NOW)).toBe(0);
  });
});

describe('ringkasan', () => {
  const sesi = [
    S('1', 'm', 'focus', '2026-12-05T09:00', '2026-12-05T10:06', 'Modeling — Coconut Tree'),
    S('2', 'm', 'break', '2026-12-05T10:06', '2026-12-05T10:21', 'Modeling — Coconut Tree'),
    S('3', 'm', 'focus', '2026-12-05T10:21', null, 'Modeling — Coconut Tree'),               // berjalan 5 jam 9 menit? tidak: 15.30 - 10.21
    S('4', 't', 'focus', '2026-12-04T13:00', '2026-12-04T13:51', 'Texturing — Palm Leaves'),
    S('5', 'x', 'focus', '2026-12-04T23:30', '2026-12-05T00:30', 'Brief klien'),                // melewati tengah malam: milik 4 Des
  ];
  it('ringkasHari: fokus, istirahat, jumlah sesi fokus (sesi berjalan ikut)', () => {
    const h = ringkasHari(sesi, '2026-12-05', NOW);
    expect(h.fokus).toBe(66 * 60 + (5 * 3600 + 9 * 60)); expect(h.istirahat).toBe(15 * 60); expect(h.sesi).toBe(2);
  });
  it('sesi melewati tengah malam dihitung di hari mulainya', () => {
    expect(ringkasHari(sesi, '2026-12-04', NOW).fokus).toBe(51 * 60 + 3600);
  });
  it('perHari: hari kosong tetap ada, urut, batas inklusif', () => {
    const h = perHari(sesi, '2026-12-03', '2026-12-05', NOW);
    expect(h.map((x) => x.key)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']); expect(h[0].fokus).toBe(0); expect(h[1].sesi).toBe(2);
  });
  it('perHari: sesi di luar rentang diabaikan', () => expect(perHari(sesi, '2026-12-05', '2026-12-05', NOW).reduce((a, x) => a + x.sesi, 0)).toBe(2));
  it('statistik: rata-rata hanya pada hari yang punya fokus', () => {
    const st = statistik(perHari([S('1', 'a', 'focus', '2026-12-01T09:00', '2026-12-01T10:00'), S('2', 'a', 'focus', '2026-12-03T09:00', '2026-12-03T11:00')], '2026-11-30', '2026-12-05', NOW));
    expect(st.hariAktif).toBe(2); expect(st.rataFokusPerHari).toBe(5400); expect(st.totalFokus).toBe(10800); expect(st.jumlahSesi).toBe(2);
  });
  it('statistik: tanpa data tidak membagi nol', () => expect(statistik(perHari([], '2026-12-01', '2026-12-05', NOW)).rataFokusPerHari).toBe(0));
  it('fokusPerTugas: istirahat tidak dihitung', () => {
    const m = fokusPerTugas(sesi, NOW);
    expect(m.get('m')).toBe(66 * 60 + 5 * 3600 + 9 * 60); expect(m.get('t')).toBe(51 * 60);
  });
});

describe('rentang', () => {
  it('minggu: Senin 30 Nov sampai hari ini 5 Des', () => { const r = hitungRentang('minggu', NOW); expect(r.dari).toBe('2026-11-30'); expect(r.sampai).toBe('2026-12-05'); expect(r.label).toBe('30 Nov – 5 Des'); });
  it('bulan: tanggal 1 sampai hari ini', () => { const r = hitungRentang('bulan', NOW); expect(r.dari).toBe('2026-12-01'); expect(r.label).toBe('1 – 5 Des'); });
  it('hari Senin: minggu hanya satu hari', () => { const r = hitungRentang('minggu', Date.parse('2026-11-30T08:00:00+07:00')); expect(r.dari).toBe('2026-11-30'); expect(r.sampai).toBe('2026-11-30'); });
  it('Minggu malam 23.59 WIB masih hari Minggu', () => expect(hitungRentang('minggu', Date.parse('2026-12-06T23:59:00+07:00')).dari).toBe('2026-11-30'));
  it('rentangValid & labelRentang & batasIso', () => {
    expect(rentangValid('bulan')).toBe('bulan'); expect(rentangValid('ngawur')).toBe('minggu'); expect(rentangValid(undefined)).toBe('minggu');
    expect(labelRentang('2026-12-01', '2026-12-05')).toBe('1 – 5 Des');
    expect(batasIso('2026-12-01', '2026-12-05')).toEqual({ dariIso: '2026-11-30T17:00:00.000Z', sampaiIso: '2026-12-05T17:00:00.000Z' });
  });
});

describe('tahap', () => {
  it('tahapDari: sebelum tanda pisah, huruf awal besar', () => {
    expect(tahapDari('Modeling — Coconut Tree')).toBe('Modeling'); expect(tahapDari('modeling - Boat')).toBe('Modeling'); expect(tahapDari('Lighting pass — Beach')).toBe('Lighting pass');
    expect(tahapDari('Concept — A — B')).toBe('Concept');
  });
  it('tahapDari: tanpa pemisah / kata bertanda hubung / kosong', () => {
    expect(tahapDari('Brief klien')).toBeNull(); expect(tahapDari('Low-poly rock')).toBeNull(); expect(tahapDari('')).toBeNull(); expect(tahapDari(null)).toBeNull(); expect(tahapDari('— Judul')).toBeNull();
  });
  it('rataPerTahap: rata-rata per tugas, urut kemunculan pertama, istirahat & tanpa tahap diabaikan', () => {
    const sesi = [
      S('1', 'c1', 'focus', '2026-12-03T09:00', '2026-12-03T09:50', 'Concept — A'), S('2', 'c2', 'focus', '2026-12-03T10:00', '2026-12-03T11:00', 'concept — B'),
      S('3', 'b1', 'focus', '2026-12-04T09:00', '2026-12-04T09:48', 'Blockout — A'), S('4', 'b1', 'break', '2026-12-04T09:48', '2026-12-04T10:00', 'Blockout — A'),
      S('5', 'z', 'focus', '2026-12-04T11:00', '2026-12-04T12:00', 'Tanpa tahap'),
    ];
    expect(rataPerTahap(sesi, NOW)).toEqual([{ tahap: 'Concept', data: 2, rata: 3300 }, { tahap: 'Blockout', data: 1, rata: 2880 }]);
  });
  it('barisRiwayat: gabung per hari & tugas, terbaru di atas', () => {
    const b = barisRiwayat([
      S('1', 'm', 'focus', '2026-12-05T09:00', '2026-12-05T10:00', 'Modeling — X'), S('2', 'm', 'break', '2026-12-05T10:00', '2026-12-05T10:15', 'Modeling — X'),
      S('3', 'm', 'focus', '2026-12-05T10:15', '2026-12-05T10:45', 'Modeling — X'), S('4', 't', 'focus', '2026-12-04T09:00', '2026-12-04T09:30', 'Texturing — Y'),
    ], NOW);
    expect(b.length).toBe(2); expect(b[0]).toMatchObject({ task_id: 'm', fokus: 5400, istirahat: 900, tahap: 'Modeling', tanggal: '2026-12-05' }); expect(b[1].task_id).toBe('t');
  });
});

describe('csvSesi', () => {
  it('header, urut waktu, BOM, CRLF', () => {
    const c = csvSesi([S('2', 'b', 'break', '2026-12-05T10:00', '2026-12-05T10:15', 'Modeling — X'), S('1', 'a', 'focus', '2026-12-05T09:00', '2026-12-05T10:00', 'Modeling — X')], NOW).split('\r\n');
    expect(c[0]).toBe('﻿Tanggal (WIB),Mulai (WIB),Selesai (WIB),Jenis,Tugas,Project,Tahap,Durasi (menit),Sumber,Catatan');
    expect(c[1]).toBe('2026-12-05,09.00,10.00,Fokus,Modeling — X,,Modeling,60,Timer,'); expect(c[2]).toContain(',Istirahat,'); expect(c[3]).toBe('');
  });
  it('judul berisi koma/kutip di-escape; rumus dinetralkan; sesi berjalan', () => {
    const c = csvSesi([S('1', 'a', 'focus', '2026-12-05T15:00', null, '=HYPERLINK("x") — "a", b')], NOW).split('\r\n')[1];
    expect(c).toBe('2026-12-05,15.00,berjalan,Fokus,"\'=HYPERLINK(""x"") — ""a"", b",,"\'=HYPERLINK(""x"")",30,Timer,');
  });
});
