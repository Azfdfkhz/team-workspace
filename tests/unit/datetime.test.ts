import { describe, expect, it } from 'vitest';
import { inputToIso, isoToInput } from '../../src/lib/datetime';

describe('datetime-local <-> WIB', () => {
  it('menafsirkan input sebagai WIB (UTC+7), bukan zona server', () => {
    expect(inputToIso('2026-12-01T09:00')).toBe('2026-12-01T02:00:00.000Z');
    expect(inputToIso('2026-12-01T00:30')).toBe('2026-11-30T17:30:00.000Z');   // lintas tanggal
  });
  it('round-trip tanpa pergeseran', () => {
    for (const v of ['2026-12-01T09:00', '2026-01-01T00:00', '2026-12-31T23:59']) expect(isoToInput(inputToIso(v))).toBe(v);
  });
  it('menolak/mengabaikan nilai kosong dan tidak valid', () => {
    expect(inputToIso('')).toBeNull(); expect(inputToIso(undefined)).toBeNull();
    expect(inputToIso('besok')).toBeNull(); expect(inputToIso('2026-13-45T99:99')).toBeNull();
    expect(isoToInput(null)).toBe(''); expect(isoToInput('bukan-tanggal')).toBe('');
  });
});
