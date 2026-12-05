import { describe, it, expect } from 'vitest';
import { GoogleApiError, friendlyGoogleError, toApiError } from '../../src/lib/google/api';

const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('error Google -> pesan ramah', () => {
  it('404 dan 403 = belum dibagikan ke akun Drive', async () => {
    const e404 = await toApiError(res(404, { error: { message: 'File not found: abc' } }));
    expect(e404.code).toBe('not_found');
    expect(friendlyGoogleError(e404, 'studio@gmail.com')).toContain('studio@gmail.com');
    expect((await toApiError(res(403, { error: { message: 'The caller does not have permission' } }))).code).toBe('forbidden');
  });
  it('izin (scope) kurang -> minta Leader menghubungkan ulang', async () => {
    const e = await toApiError(res(403, { error: { message: 'Request had insufficient authentication scopes.', details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] } }));
    expect(e.code).toBe('scope');
    expect(friendlyGoogleError(e)).toContain('menghubungkan ulang');
  });
  it('API belum diaktifkan di Google Cloud', async () => {
    const e = await toApiError(res(403, { error: { message: 'Google Docs API has not been used in project 123 before or it is disabled.', details: [{ reason: 'SERVICE_DISABLED' }] } }));
    expect(e.code).toBe('api_disabled');
    expect(friendlyGoogleError(e)).toContain('diaktifkan');
  });
  it('429 dan error lain', async () => {
    expect((await toApiError(res(429, {}))).code).toBe('rate');
    expect((await toApiError(res(500, { error: { message: 'boom' } }))).code).toBe('other');
    expect(friendlyGoogleError(new Error('x'))).toBe('x');
    expect(friendlyGoogleError(new GoogleApiError('Google menolak permintaan: boom', 'other', 500))).toContain('boom');
  });
});
