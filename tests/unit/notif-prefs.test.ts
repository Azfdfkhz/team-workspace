import { describe, it, expect } from 'vitest';
import { GRUP_NOTIF, SEMUA_KUNCI, nilaiNotif } from '../../src/lib/notif-prefs';

describe('preferensi notifikasi', () => {
  it('memakai nilai bawaan bila belum ada pilihan tersimpan', () => {
    const n = nilaiNotif(null);
    expect(n.tugas_baru).toBe(true);
    expect(n.tugas_terlambat).toBe(false);
    expect(n.asset_diubah).toBe(false);
  });
  it('pilihan tersimpan menimpa bawaan; nilai bukan boolean diabaikan', () => {
    const n = nilaiNotif({ tugas_baru: false, tugas_terlambat: true, gdd_diperbarui: 'ya' });
    expect(n.tugas_baru).toBe(false);
    expect(n.tugas_terlambat).toBe(true);
    expect(n.gdd_diperbarui).toBe(true);
  });
  it('semua kunci unik dan sama dengan daftar yang dikenal database (7)', () => {
    const semua = GRUP_NOTIF.flatMap((g) => g.item.map((i) => i.kunci));
    expect(new Set(semua).size).toBe(semua.length);
    expect(SEMUA_KUNCI.size).toBe(7);
  });
});
