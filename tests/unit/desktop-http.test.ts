import { describe, expect, it } from 'vitest';
import { ApiError, dbError, extOf, MIME_BY_EXT } from '../../src/lib/desktop/http';

const code = (m: string, c?: string) => { try { dbError({ message: m, code: c }); } catch (e) { return (e as ApiError).code; } };
describe('desktop dbError mapping', () => {
  it('maps RPC/RLS failures to stable codes', () => {
    expect(code('Not allowed')).toBe('forbidden');
    expect(code('new row violates row-level security policy', '42501')).toBe('forbidden');
    expect(code('Task not found')).toBe('not_found');
    expect(code('Transition todo -> completed is not allowed')).toBe('conflict');
    expect(code('Submission is empty')).toBe('validation');
    expect(code('boom')).toBe('server');
  });
});
describe('upload helpers', () => {
  it('derives extension and only allows whitelisted types', () => {
    expect(extOf('Laporan.FINAL.PDF')).toBe('pdf');
    expect(MIME_BY_EXT[extOf('malware.exe')]).toBeUndefined();
  });
});
