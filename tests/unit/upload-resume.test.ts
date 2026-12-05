import { describe, it, expect } from 'vitest';
import { loadPending, savePending, removePending, sameFile, RESUME_TTL_MS, type Pending } from '../../src/lib/upload-resume';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };
const P = (o: Partial<Pending> = {}): Pending => ({ token: 'T1', name: 'a.mp4', size: 100, modified: 5, sent: 0, createdAt: 1000, ...o });

describe('upload-resume (tiket tersimpan di browser)', () => {
  it('menyimpan, memuat, dan memperbarui progres tanpa menambah masa berlaku tiket', () => {
    const s = mem(); savePending('t1', P(), s, 1000);
    savePending('t1', P({ sent: 40, createdAt: 99999 }), s, 2000);      // tiket sama -> createdAt lama dipertahankan
    const [p] = loadPending('t1', s, 3000);
    expect(p.sent).toBe(40); expect(p.createdAt).toBe(1000); expect(loadPending('t1', s, 3000)).toHaveLength(1);
  });
  it('tiket baru untuk file yang sama menggantikan yang lama', () => {
    const s = mem(); savePending('t1', P(), s, 1000); savePending('t1', P({ token: 'T2', createdAt: 2000 }), s, 2000);
    expect(loadPending('t1', s, 2500).map((x) => x.token)).toEqual(['T2']);
  });
  it('terpisah per tugas', () => {
    const s = mem(); savePending('t1', P(), s, 1000);
    expect(loadPending('t2', s, 1000)).toEqual([]);
  });
  it('yang kedaluwarsa tidak dimuat', () => {
    const s = mem(); savePending('t1', P(), s, 1000);
    expect(loadPending('t1', s, 1000 + RESUME_TTL_MS + 1)).toEqual([]);
  });
  it('removePending hanya menghapus file yang cocok; kosong -> kunci dibersihkan', () => {
    const s = mem(); savePending('t1', P(), s, 1000); savePending('t1', P({ name: 'b.mp4' }), s, 1000);
    removePending('t1', { name: 'a.mp4', size: 100, lastModified: 5 }, s, 1000);
    expect(loadPending('t1', s, 1000).map((x) => x.name)).toEqual(['b.mp4']);
    removePending('t1', { name: 'b.mp4', size: 100, lastModified: 5 }, s, 1000);
    expect(s.m.size).toBe(0);
  });
  it('sameFile: nama, ukuran, dan tanggal-ubah harus sama semua', () => {
    expect(sameFile(P(), { name: 'a.mp4', size: 100, lastModified: 5 })).toBe(true);
    expect(sameFile(P(), { name: 'a.mp4', size: 101, lastModified: 5 })).toBe(false);
    expect(sameFile(P(), { name: 'a.mp4', size: 100, lastModified: 6 })).toBe(false);
  });
  it('data rusak / penyimpanan tidak ada tidak membuat error', () => {
    const s = mem(); s.setItem('tw-upload-resume:t1', '{bukan json'); expect(loadPending('t1', s)).toEqual([]);
    expect(loadPending('t1', null)).toEqual([]); expect(() => savePending('t1', P(), null)).not.toThrow();
  });
});
