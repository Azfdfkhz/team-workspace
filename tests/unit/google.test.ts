import { describe, it, expect, vi, afterEach } from 'vitest';
import { randomBytes } from 'crypto';
import { encryptSecret, decryptSecret, getEncryptionKey } from '../../src/lib/google/crypto';
import { buildAuthUrl, GOOGLE_SCOPES, missingScopes, exchangeCode, findOrCreateRootFolder, getAccountEmail, missingConfig } from '../../src/lib/google/oauth';

const key = randomBytes(32);
const cfg = { clientId: 'cid', clientSecret: 'secret', redirectUri: 'http://localhost:3000/api/google/callback' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('enkripsi token', () => {
  it('bisa dienkripsi lalu dibuka kembali', () => expect(decryptSecret(encryptSecret('refresh-abc', key), key)).toBe('refresh-abc'));
  it('hasil enkripsi tidak memuat teks aslinya', () => expect(encryptSecret('refresh-abc', key)).not.toContain('refresh-abc'));
  it('enkripsi yang sama menghasilkan keluaran berbeda (IV acak)', () => expect(encryptSecret('x', key)).not.toBe(encryptSecret('x', key)));
  it('kunci yang salah ditolak', () => expect(() => decryptSecret(encryptSecret('x', key), randomBytes(32))).toThrow(/Hubungkan ulang/));
  it('data yang diubah ditolak', () => {
    const [v, iv, tag, data] = encryptSecret('refresh-abc', key).split('.');
    const bad = Buffer.from(data, 'base64'); bad[0] ^= 1;
    expect(() => decryptSecret([v, iv, tag, bad.toString('base64')].join('.'), key)).toThrow();
  });
  it('format tidak dikenal ditolak', () => expect(() => decryptSecret('bukan-format', key)).toThrow(/tidak dikenali/));
  it('kunci .env harus 64 heksadesimal', () => {
    expect(() => getEncryptionKey({ INTEGRATION_TOKEN_ENCRYPTION_KEY: 'pendek' })).toThrow(/64 karakter/);
    expect(getEncryptionKey({ INTEGRATION_TOKEN_ENCRYPTION_KEY: key.toString('hex') }).length).toBe(32);
  });
});

describe('konfigurasi dan URL otorisasi', () => {
  it('melaporkan hanya nama variabel yang kosong', () =>
    expect(missingConfig({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: ' ', INTEGRATION_TOKEN_ENCRYPTION_KEY: 'k' }))
      .toEqual(['GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI']));
  it('izin yang tidak dicentang pengguna terdeteksi', () => {
    expect(missingScopes(GOOGLE_SCOPES.join(' '))).toEqual([]);
    expect(missingScopes(GOOGLE_SCOPES[0])).toEqual(GOOGLE_SCOPES.slice(1));
    expect(missingScopes(undefined)).toEqual(GOOGLE_SCOPES);
  });
  it('URL otorisasi: offline, consent, state, dan semua scope yang dibutuhkan', () => {
    const p = new URL(buildAuthUrl(cfg, 'STATE123')).searchParams;
    expect(p.get('access_type')).toBe('offline');
    expect(p.get('prompt')).toBe('consent');
    expect(p.get('state')).toBe('STATE123');
    expect(p.get('scope')).toBe(GOOGLE_SCOPES.join(' '));
    expect(p.get('redirect_uri')).toBe(cfg.redirectUri);
    expect(p.get('response_type')).toBe('code');
  });
});

describe('panggilan Google (fetch dipalsukan)', () => {
  it('tukar code berhasil', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ access_token: 'AT', refresh_token: 'RT' })));
    expect(await exchangeCode(cfg, 'kode')).toEqual({ accessToken: 'AT', refreshToken: 'RT' });
  });
  it('tukar code gagal -> pesan Google dipakai', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: 'invalid_grant', error_description: 'Bad Request' }, 400)));
    await expect(exchangeCode(cfg, 'kode')).rejects.toThrow(/Bad Request/);
  });
  it('membaca email akun', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ user: { emailAddress: 'drive@tim.id' } })));
    expect(await getAccountEmail('AT')).toBe('drive@tim.id');
  });
  it('folder akar lama masih valid -> dipakai ulang tanpa membuat baru', async () => {
    const f = vi.fn().mockResolvedValue(json({ id: 'F1', trashed: false })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateRootFolder('AT', 'Team Workspace', 'F1')).toBe('F1');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('folder lama di sampah -> dibuat baru', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ id: 'F1', trashed: true })).mockResolvedValueOnce(json({ id: 'F2' })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateRootFolder('AT', 'Team Workspace', 'F1')).toBe('F2');
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('folder lama tidak ada (404) -> dibuat baru', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ error: { message: 'not found' } }, 404)).mockResolvedValueOnce(json({ id: 'F3' })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateRootFolder('AT', 'Team Workspace', 'F1')).toBe('F3');
  });
  it('belum ada folder -> dibuat baru dengan tipe folder', async () => {
    const f = vi.fn().mockResolvedValue(json({ id: 'NEW' })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateRootFolder('AT', 'Team Workspace', null)).toBe('NEW');
    expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string)).toEqual({ name: 'Team Workspace', mimeType: 'application/vnd.google-apps.folder' });
  });
  it('error selain 404 saat cek folder -> dilempar, tidak membuat folder ganda', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: { message: 'boom' } }, 500)));
    await expect(findOrCreateRootFolder('AT', 'Team Workspace', 'F1')).rejects.toThrow(/boom/);
  });
});