import { describe, it, expect, vi, afterEach } from 'vitest';
import { randomBytes } from 'crypto';
import { safeName, findOrCreateFolder, startResumableUpload, putChunk, UploadSessionExpired, deleteFile, openFile } from '../../src/lib/google/drive';
import { getDriveAccess } from '../../src/lib/google/connection';
import { encryptSecret } from '../../src/lib/google/crypto';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('safeName', () => {
  it('membuang karakter terlarang dan merapikan spasi', () => expect(safeName('  Laporan / Q1: "final"?  ', 'x')).toBe('Laporan - Q1- -final--'));
  it('memakai cadangan bila kosong', () => { expect(safeName('   ', 'Tugas')).toBe('Tugas'); expect(safeName(null, 'Tugas')).toBe('Tugas'); });
  it('membatasi panjang', () => expect(safeName('a'.repeat(300), 'x', 80).length).toBe(80));
});

describe('findOrCreateFolder', () => {
  it('memakai folder yang sudah ada (dicari lewat tanda, bukan nama)', async () => {
    const f = vi.fn().mockResolvedValue(json({ files: [{ id: 'F1' }] })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateFolder('AT', { name: 'Proyek', parentId: 'ROOT', key: 'projectId', value: 'p1' })).toBe('F1');
    expect(f).toHaveBeenCalledTimes(1);
    const url = new URL(String(f.mock.calls[0][0])).searchParams.get('q')!;
    expect(url).toContain("'ROOT' in parents");
    expect(url).toContain("key='projectId' and value='p1'");
  });
  it('membuat folder baru bila belum ada, lengkap dengan induk & tanda', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ files: [] })).mockResolvedValueOnce(json({ id: 'NEW' })); vi.stubGlobal('fetch', f);
    expect(await findOrCreateFolder('AT', { name: 'Proyek', parentId: 'ROOT', key: 'taskId', value: 't1' })).toBe('NEW');
    expect(JSON.parse((f.mock.calls[1][1] as RequestInit).body as string)).toEqual({
      name: 'Proyek', mimeType: 'application/vnd.google-apps.folder', parents: ['ROOT'], appProperties: { taskId: 't1' },
    });
  });
  it('tanda kutip di nilai tidak merusak query', async () => {
    const f = vi.fn().mockResolvedValue(json({ files: [{ id: 'F' }] })); vi.stubGlobal('fetch', f);
    await findOrCreateFolder('AT', { name: 'x', parentId: "R'OOT", key: 'k', value: 'v' });
    expect(new URL(String(f.mock.calls[0][0])).searchParams.get('q')).toContain("'R\\'OOT' in parents");
  });
  it('error Google dilempar (tidak membuat folder ganda)', async () => {
    const f = vi.fn().mockResolvedValue(json({ error: { message: 'boom' } }, 500)); vi.stubGlobal('fetch', f);
    await expect(findOrCreateFolder('AT', { name: 'x', parentId: 'R', key: 'k', value: 'v' })).rejects.toThrow(/boom/);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('upload bertahap (resumable)', () => {
  const SESSION = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=XYZ';
  it('membuka sesi: kirim nama, folder induk, ukuran & tipe; mengembalikan alamat sesi', async () => {
    const f = vi.fn().mockResolvedValue(new Response('{}', { status: 200, headers: { Location: SESSION } })); vi.stubGlobal('fetch', f);
    expect(await startResumableUpload('AT', { name: 'model.fbx', mimeType: 'application/octet-stream', size: 123456789, parentId: 'TASK' })).toBe(SESSION);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('uploadType=resumable');
    const h = init.headers as Record<string, string>;
    expect(h['X-Upload-Content-Length']).toBe('123456789');
    expect(h['X-Upload-Content-Type']).toBe('application/octet-stream');
    expect(h.Authorization).toBe('Bearer AT');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'model.fbx', parents: ['TASK'] });
  });
  it('alamat sesi dari luar Google ditolak', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200, headers: { Location: 'https://evil.example/x' } })));
    await expect(startResumableUpload('AT', { name: 'a', mimeType: 'a/b', size: 1, parentId: 'T' })).rejects.toThrow(/alamat upload/);
  });
  it('sesi gagal dibuka -> error Google', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: { message: 'storageQuotaExceeded' } }, 403)));
    await expect(startResumableUpload('AT', { name: 'a', mimeType: 'a/b', size: 1, parentId: 'T' })).rejects.toThrow(/storageQuotaExceeded/);
  });
  it('potongan belum terakhir (308) -> bagian yang diterima dibaca dari header Range', async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 308, headers: { Range: 'bytes=0-4194303' } })); vi.stubGlobal('fetch', f);
    expect(await putChunk(SESSION, { start: 0, total: 10_000_000, data: new Uint8Array(4194304) })).toEqual({ done: false, next: 4194304 });
    const init = f.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['Content-Range']).toBe('bytes 0-4194303/10000000');
    expect(init.redirect).toBe('manual');
  });
  it('308 tanpa Range = belum ada yang diterima (next 0)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 308 })));
    expect(await putChunk(SESSION, { start: 0, total: 5, data: new Uint8Array(0) })).toEqual({ done: false, next: 0 });
  });
  it('potongan kosong = pertanyaan status (Content-Range bytes */total, tanpa isi)', async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 308, headers: { Range: 'bytes=0-999' } })); vi.stubGlobal('fetch', f);
    await putChunk(SESSION, { start: 0, total: 5000, data: new Uint8Array(0) });
    const init = f.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)['Content-Range']).toBe('bytes */5000');
    expect(init.body).toBeUndefined();
  });
  it('potongan terakhir (200) -> ID file', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'DRIVE-ID' })));
    expect(await putChunk(SESSION, { start: 4194304, total: 4194310, data: new Uint8Array(6) })).toEqual({ done: true, fileId: 'DRIVE-ID' });
  });
  it('sesi kedaluwarsa (404) -> UploadSessionExpired', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
    await expect(putChunk(SESSION, { start: 0, total: 5, data: new Uint8Array(5) })).rejects.toBeInstanceOf(UploadSessionExpired);
  });
  it('error server Google (503) dilempar apa adanya', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: { message: 'backend' } }, 503)));
    await expect(putChunk(SESSION, { start: 0, total: 5, data: new Uint8Array(5) })).rejects.toThrow(/backend/);
  });
});

describe('deleteFile / openFile', () => {
  it('deleteFile tidak pernah melempar error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(deleteFile('AT', 'F')).resolves.toBeUndefined();
  });
  it('openFile meminta alt=media dengan token', async () => {
    const f = vi.fn().mockResolvedValue(new Response('x')); vi.stubGlobal('fetch', f);
    await openFile('AT', 'F 1');
    expect(String(f.mock.calls[0][0])).toContain('/files/F%201?alt=media');
    expect((f.mock.calls[0][1] as RequestInit).headers).toEqual({ Authorization: 'Bearer AT' });
  });
});

describe('getDriveAccess', () => {
  const key = randomBytes(32).toString('hex');
  const env = () => { vi.stubEnv('INTEGRATION_TOKEN_ENCRYPTION_KEY', key); vi.stubEnv('GOOGLE_CLIENT_ID', 'cid'); vi.stubEnv('GOOGLE_CLIENT_SECRET', 's'); vi.stubEnv('GOOGLE_REDIRECT_URI', 'http://x/cb'); };
  const sbWith = (data: unknown, error: unknown = null) => ({ rpc: vi.fn().mockResolvedValue({ data, error }) }) as any;
  it('belum terhubung -> null', async () => { env(); expect(await getDriveAccess(sbWith([]))).toBeNull(); });
  it('terhubung -> access token + folder akar', async () => {
    env(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ access_token: 'AT' })));
    const enc = encryptSecret('RT', Buffer.from(key, 'hex'));
    expect(await getDriveAccess(sbWith([{ encrypted_refresh_token: enc, root_folder_id: 'ROOT' }]))).toEqual({ accessToken: 'AT', rootFolderId: 'ROOT' });
  });
  it('izin dicabut/kedaluwarsa -> pesan ramah untuk Leader', async () => {
    env(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400)));
    const enc = encryptSecret('RT', Buffer.from(key, 'hex'));
    await expect(getDriveAccess(sbWith([{ encrypted_refresh_token: enc, root_folder_id: 'ROOT' }]))).rejects.toThrow(/kedaluwarsa.*Leader/);
  });
  it('kunci enkripsi salah -> pesan ramah', async () => {
    env();
    const enc = encryptSecret('RT', randomBytes(32));
    await expect(getDriveAccess(sbWith([{ encrypted_refresh_token: enc, root_folder_id: 'ROOT' }]))).rejects.toThrow(/kedaluwarsa.*Leader/);
  });
  it('folder akar kosong -> minta hubungkan ulang', async () => {
    env(); await expect(getDriveAccess(sbWith([{ encrypted_refresh_token: 'x', root_folder_id: null }]))).rejects.toThrow(/menghubungkan ulang/);
  });
});