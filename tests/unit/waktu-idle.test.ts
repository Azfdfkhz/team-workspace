import { describe, it, expect } from 'vitest';
import { potongOtomatis, perluTanya, BATAS } from '@/lib/waktu';

const T0 = Date.parse('2026-12-05T08:00:00Z'); const iso = (ms: number) => new Date(ms).toISOString(); const mnt = (n: number) => n * 60_000;
const sesi = (seen: number, conf: number, mulai = T0) => ({ started_at: iso(mulai), last_seen_at: iso(seen), confirmed_at: iso(conf) });

describe('timer lupa dijeda (0013)', () => {
  it('masih sah selama ada sinyal & aktivitas', () => expect(potongOtomatis(sesi(T0 + mnt(59), T0 + mnt(59)), T0 + mnt(60))).toBeNull());
  it('tanpa sinyal > 30 menit: ditutup di sinyal terakhir, bukan sekarang', () => {
    const r = potongOtomatis(sesi(T0 + mnt(40), T0 + mnt(40)), T0 + mnt(200));
    expect(r).toEqual({ ended_at: iso(T0 + mnt(40)), alasan: 'idle' });
  });
  it('tepat 30 menit belum ditutup', () => expect(potongOtomatis(sesi(T0, T0), T0 + BATAS.idleMs)).toBeNull());
  it('sinyal ada tapi 4 jam tanpa aktivitas: ditutup di konfirmasi + 4 jam', () => {
    const now = T0 + mnt(300);
    expect(potongOtomatis(sesi(now - mnt(1), T0), now)).toEqual({ ended_at: iso(T0 + BATAS.limitMs), alasan: 'limit' });
  });
  it('idle dan batas sama-sama lewat: pakai yang lebih awal', () => {
    expect(potongOtomatis(sesi(T0 + mnt(100), T0), T0 + mnt(1000))?.alasan).toBe('idle');
    expect(potongOtomatis(sesi(T0 + mnt(300), T0), T0 + mnt(1000))).toEqual({ ended_at: iso(T0 + BATAS.limitMs), alasan: 'limit' });
  });
  it('tidak pernah berakhir sebelum sesi dimulai', () => {
    expect(potongOtomatis(sesi(T0 - mnt(5), T0 - mnt(5), T0), T0 + mnt(500))?.ended_at).toBe(iso(T0));
  });
  it('banner "Masih mengerjakan?" muncul setelah 90 menit tanpa aktivitas', () => {
    expect(perluTanya(iso(T0), T0 + mnt(90))).toBe(false); expect(perluTanya(iso(T0), T0 + mnt(91))).toBe(true);
  });
});
