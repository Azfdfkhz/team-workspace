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
    // Regresi 0005: pesan konflik tidak boleh tertelan pola "Not allowed".
    expect(code('Task is archived and cannot be changed')).toBe('conflict');
    expect(code('Task is already archived')).toBe('conflict');
    expect(code('Task is completed and assignees cannot be changed')).toBe('conflict');
    expect(code('Not allowed')).toBe('forbidden');
    expect(code('Members may only start work on assigned tasks')).toBe('forbidden');
    expect(code('Title is required')).toBe('validation');
    expect(code('Comment is empty')).toBe('validation');
    expect(code('Comment not found')).toBe('not_found');
  });
});
describe('upload helpers', () => {
  it('derives extension and only allows whitelisted types', () => {
    expect(extOf('Laporan.FINAL.PDF')).toBe('pdf');
    expect(MIME_BY_EXT[extOf('malware.exe')]).toBeUndefined();
  });
});
