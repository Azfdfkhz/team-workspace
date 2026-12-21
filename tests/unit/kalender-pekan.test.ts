import { expect, it } from 'vitest';
import { pekanKe, susunLajur } from '../../src/lib/kalender';
it('pekan ISO dan lajur', () => {
  expect(pekanKe('2026-12-21')).toBe(52);
  expect(susunLajur([{ mulai: 0, selesai: 60 }, { mulai: 30, selesai: 90 }, { mulai: 90, selesai: 99 }]).map((b) => [b.lajur, b.dari])).toEqual([[0, 2], [1, 2], [0, 1]]);
});
