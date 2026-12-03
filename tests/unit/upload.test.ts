import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { randomBytes } from 'crypto';
import { seal, unseal } from '../../src/lib/google/seal';
import { uploadToDrive, removeFromDrive } from '../../src/lib/upload-client';
import { CHUNK_SIZE } from '../../src/lib/upload-shared';

beforeEach(() => vi.stubEnv('INTEGRATION_TOKEN_ENCRYPTION_KEY', randomBytes(32).toString('hex')));
afterEach(() => vi.unstubAllEnvs());

describe('segel (tiket & bukti upload)', () => {
  it('bisa dibuka kembali dengan jenis yang sama', () => {
    expect(unseal(seal('receipt', { fid: 'F1', uid: 'u1' }, 60), 'receipt')).toMatchObject({ fid: 'F1', uid: 'u1', p: 'receipt' });
  });
  it('jenis berbeda ditolak (tiket sesi tidak bisa dipakai sebagai bukti)', () => {
    expect(unseal(seal('session', { u: 'x' }, 60), 'receipt')).toBeNull();
  });
  it('kedaluwarsa ditolak', () => {
    const t = seal('receipt', { a: 1 }, 10, 1_000_000_000_000);
    expect(unseal(t, 'receipt', 1_000_000_000_000 + 5_000)).not.toBeNull();
    expect(unseal(t, 'receipt', 1_000_000_000_000 + 11_000)).toBeNull();
  });
  it('dipalsukan / rusak / kosong ditolak', () => {
    const t = seal('receipt', { a: 1 }, 60); const parts = t.split('.'); const bad = Buffer.from(parts[3], 'base64'); bad[0] ^= 1;
    expect(unseal([...parts.slice(0, 3), bad.toString('base64')].join('.'), 'receipt')).toBeNull();
    expect(unseal('sampah', 'receipt')).toBeNull(); expect(unseal('', 'receipt')).toBeNull();
  });
});

// Server palsu: meniru endpoint /api/drive/upload (mulai, terima potongan, hapus) dengan kegagalan yang bisa diatur.
function fakeServer(total: number, opt: { failAt?: number[]; mode?: 'drop' | 'ok-then-lose'; initial?: number } = {}) {
  let received = opt.initial ?? 0; let call = 0; const log: string[] = [];
  const fetchFn = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const method = init?.method;
    if (method === 'POST') return new Response(JSON.stringify({ token: 'TIKET' }), { status: 200 });
    if (method === 'DELETE') return new Response(JSON.stringify({ ok: true }), { status: 200 });
    const h = init!.headers as Record<string, string>; const start = Number(h['x-start']);
    const len = init!.body ? (init!.body as ArrayBuffer).byteLength : 0;
    call++;
    if (len === 0) { log.push(`status->${received}`); return new Response(JSON.stringify({ done: false, next: received }), { status: 200 }); }
    if (opt.failAt?.includes(call)) {
      if (opt.mode === 'ok-then-lose') received = Math.max(received, start + len);   // Google menerima, tapi jawabannya hilang
      throw new TypeError('network down');
    }
    expect(start).toBe(received);                       // harus berurutan, tanpa lubang
    received = start + len; log.push(`chunk@${start}+${len}`);
    return received >= total ? new Response(JSON.stringify({ done: true, receipt: 'BUKTI' }), { status: 200 }) : new Response(JSON.stringify({ done: false, next: received }), { status: 200 });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, log, calls: fetchFn, get received() { return received; } };
}
const fileOf = (n: number) => new File([new Uint8Array(n)], 'model.fbx', { type: '' });
const noWait = async () => {};

describe('uploadToDrive (sisi browser)', () => {
  it('file kecil: satu potongan, mengembalikan bukti', async () => {
    const s = fakeServer(1000);
    expect(await uploadToDrive(fileOf(1000), { taskId: 't', fetchFn: s.fetchFn })).toBe('BUKTI');
    expect(s.log).toEqual(['chunk@0+1000']);
  });
  it('file besar dipotong sesuai CHUNK_SIZE dan progres naik terus', async () => {
    const total = CHUNK_SIZE * 2 + 5; const s = fakeServer(total); const prog: number[] = [];
    await uploadToDrive(fileOf(total), { taskId: 't', fetchFn: s.fetchFn, onProgress: (x) => prog.push(x) });
    expect(s.log).toEqual([`chunk@0+${CHUNK_SIZE}`, `chunk@${CHUNK_SIZE}+${CHUNK_SIZE}`, `chunk@${CHUNK_SIZE * 2}+5`]);
    expect(prog).toEqual([CHUNK_SIZE, CHUNK_SIZE * 2, total]);
  });
  it('koneksi putus di tengah -> mencoba lagi dan tetap selesai', async () => {
    const total = CHUNK_SIZE * 2; const s = fakeServer(total, { failAt: [2] });
    expect(await uploadToDrive(fileOf(total), { taskId: 't', fetchFn: s.fetchFn, wait: noWait })).toBe('BUKTI');
    expect(s.received).toBe(total);
  });
  it('Google sudah menerima potongan tetapi jawabannya hilang -> melanjutkan dari posisi yang benar, tidak mengirim ganda', async () => {
    const total = CHUNK_SIZE * 3; const s = fakeServer(total, { failAt: [2], mode: 'ok-then-lose' });
    expect(await uploadToDrive(fileOf(total), { taskId: 't', fetchFn: s.fetchFn, wait: noWait })).toBe('BUKTI');
    expect(s.received).toBe(total);
  });
  it('gagal terus -> berhenti dengan error setelah batas percobaan', async () => {
    const f = vi.fn(async (_u: unknown, init?: RequestInit) => { if (init?.method === 'POST') return new Response(JSON.stringify({ token: 'T' })); throw new TypeError('offline'); });
    await expect(uploadToDrive(fileOf(10), { taskId: 't', fetchFn: f as unknown as typeof fetch, wait: noWait, retries: 2 })).rejects.toThrow(/offline/);
  });
  it('kesalahan 4xx (mis. tiket salah) -> langsung berhenti, tidak diulang', async () => {
    const f = vi.fn(async (_u: unknown, init?: RequestInit) => init?.method === 'POST'
      ? new Response(JSON.stringify({ token: 'T' })) : new Response(JSON.stringify({ error: 'Tiket upload tidak valid' }), { status: 403 }));
    await expect(uploadToDrive(fileOf(10), { taskId: 't', fetchFn: f as unknown as typeof fetch, wait: noWait })).rejects.toThrow(/Tiket upload tidak valid/);
    expect(f).toHaveBeenCalledTimes(2);   // 1 mulai + 1 kirim, tanpa pengulangan
  });
  it('gagal memulai (mis. Drive belum terhubung) -> pesan dari server ditampilkan', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: 'Google Drive belum terhubung.' }), { status: 409 }));
    await expect(uploadToDrive(fileOf(10), { taskId: 't', fetchFn: f as unknown as typeof fetch })).rejects.toThrow(/belum terhubung/);
  });
  it('removeFromDrive mengirim DELETE dengan bukti', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ ok: true })));
    await removeFromDrive('BUKTI', f as unknown as typeof fetch);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('DELETE'); expect(JSON.parse(init.body as string)).toEqual({ receipt: 'BUKTI' });
  });
});

describe('uploadToDrive: melanjutkan setelah halaman ditutup (resumeToken)', () => {
  const methods = (s: ReturnType<typeof fakeServer>) => s.calls.mock.calls.map((c: any[]) => c[1]?.method);
  it('sesi baru: onToken dipanggil dengan tiket dari server', async () => {
    const s = fakeServer(1000); const tokens: string[] = [];
    await uploadToDrive(fileOf(1000), { taskId: 't', fetchFn: s.fetchFn, onToken: (t) => tokens.push(t) });
    expect(tokens).toEqual(['TIKET']);
  });
  it('dengan tiket lama: tidak membuka sesi baru, lanjut dari posisi yang dilaporkan Google', async () => {
    const total = CHUNK_SIZE * 3; const s = fakeServer(total, { initial: CHUNK_SIZE }); const prog: number[] = [];
    const tokens: string[] = [];
    expect(await uploadToDrive(fileOf(total), { taskId: 't', fetchFn: s.fetchFn, resumeToken: 'LAMA', onToken: (t) => tokens.push(t), onProgress: (x) => prog.push(x) })).toBe('BUKTI');
    expect(methods(s)).not.toContain('POST');
    expect(tokens).toEqual([]);
    expect(s.log).toEqual([`status->${CHUNK_SIZE}`, `chunk@${CHUNK_SIZE}+${CHUNK_SIZE}`, `chunk@${CHUNK_SIZE * 2}+${CHUNK_SIZE}`]);
    expect(prog[0]).toBe(CHUNK_SIZE);   // progres langsung menunjukkan bagian yang sudah ada
  });
  it('tiket lama sudah kedaluwarsa (4xx) -> dibuang, mulai sesi baru dari awal', async () => {
    const total = 1000; let received = 0;
    const f = vi.fn(async (_u: unknown, init?: RequestInit) => {
      if (init?.method === 'POST') return new Response(JSON.stringify({ token: 'BARU' }), { status: 200 });
      const h = init!.headers as Record<string, string>;
      if (h['x-upload-token'] === 'LAMA') return new Response(JSON.stringify({ error: 'Sesi upload sudah kedaluwarsa.' }), { status: 410 });
      received = Number(h['x-start']) + ((init!.body as ArrayBuffer)?.byteLength ?? 0);
      return new Response(JSON.stringify({ done: received >= total, receipt: 'BUKTI', next: received }), { status: 200 });
    });
    const tokens: string[] = [];
    expect(await uploadToDrive(fileOf(total), { taskId: 't', fetchFn: f as unknown as typeof fetch, resumeToken: 'LAMA', onToken: (t) => tokens.push(t) })).toBe('BUKTI');
    expect(tokens).toEqual(['BARU']);
    expect(received).toBe(total);
  });
  it('file ternyata sudah lengkap di Google -> langsung mengembalikan bukti tanpa mengirim apa pun', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ done: true, receipt: 'SUDAH' }), { status: 200 }));
    expect(await uploadToDrive(fileOf(1000), { taskId: 't', fetchFn: f as unknown as typeof fetch, resumeToken: 'LAMA' })).toBe('SUDAH');
    expect(f).toHaveBeenCalledTimes(1);
  });
});
