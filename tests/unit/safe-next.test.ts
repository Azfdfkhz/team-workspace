import { describe, expect, it } from 'vitest';
import { safeNext } from '../../src/lib/safe-next';

const O = 'https://app.test';
describe('safeNext', () => {
  it('menerima alamat di dalam aplikasi', () => {
    expect(safeNext('/invite/abc', O)).toBe('/invite/abc');
    expect(safeNext('/tasks/1?warn=x#y', O)).toBe('/tasks/1?warn=x#y');
  });
  it.each([null, '', 'tasks', 'javascript:alert(1)', 'https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', '/..//evil.com'])(
    'menolak %s', (v) => expect(safeNext(v, O)).toBe('/'));
});
