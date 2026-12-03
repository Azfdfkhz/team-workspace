// Logika upload di sisi BROWSER: memotong file jadi potongan 4 MB, mengirim satu per satu ke server kita
// (yang meneruskan ke Google Drive), dan otomatis mencoba lagi / melanjutkan kalau koneksi putus.
// Dipisah dari tampilan supaya bisa dites tanpa browser.
import { CHUNK_SIZE } from './upload-shared';

type Opts = {
  taskId: string;
  onProgress?: (sent: number, total: number) => void;
  signal?: AbortSignal;
  fetchFn?: typeof fetch;
  retries?: number;                       // berapa kali mencoba lagi per potongan
  resumeToken?: string;                   // tiket sesi dari upload sebelumnya (disimpan di browser) -> lanjutkan, bukan mulai dari nol
  onToken?: (token: string) => void;      // dipanggil saat sesi BARU dibuka, supaya tiketnya bisa disimpan untuk melanjutkan nanti
  wait?: (ms: number) => Promise<void>;   // dipisah supaya tes tidak perlu menunggu sungguhan
};

const ENDPOINT = '/api/drive/upload';
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

class Fatal extends Error {}   // kesalahan yang tidak ada gunanya diulang (mis. tidak punya hak)

async function errorOf(res: Response, fallback: string): Promise<string> {
  try { const j = await res.json(); if (j?.error) return String(j.error); } catch { /* bukan JSON */ }
  return fallback;
}

/** Mengunggah satu file ke Google Drive. Mengembalikan "bukti upload" (teks bersegel) untuk dikirim saat Submit. */
export async function uploadToDrive(file: File, o: Opts): Promise<string> {
  const f = o.fetchFn ?? fetch;
  const retries = o.retries ?? 5;
  const wait = o.wait ?? sleep;

  let token: string | undefined = o.resumeToken;

  const begin = async () => {
    const start = await f(ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: o.signal,
      body: JSON.stringify({ taskId: o.taskId, name: file.name, type: file.type, size: file.size }),
    });
    if (!start.ok) throw new Error(await errorOf(start, 'Gagal memulai upload.'));
    token = (await start.json()).token as string;
    o.onToken?.(token);
  };

  // Satu kali kirim. Mengembalikan hasil JSON dari server, atau melempar Error.
  const send = async (offset: number, body: ArrayBuffer | null) => {
    const res = await f(ENDPOINT, {
      method: 'PUT', signal: o.signal, body,
      headers: { 'x-upload-token': String(token), 'x-start': String(offset) },
    });
    if (res.ok) return res.json() as Promise<{ done: boolean; next?: number; receipt?: string }>;
    const msg = await errorOf(res, `Server menjawab ${res.status}.`);
    // 4xx = kesalahan yang tidak akan sembuh dengan mengulang (tiket salah, sesi hilang, dll.)
    if (res.status >= 400 && res.status < 500) throw new Fatal(msg);
    throw new Error(msg);
  };

  let offset = 0;
  if (token) {
    // Melanjutkan sesi lama (mis. halaman sempat ditutup): tanya Google dulu bagian mana yang sudah diterima.
    // Tiket sudah tidak berlaku (4xx, mis. kedaluwarsa 24 jam) -> buang dan mulai dari awal.
    let q: { done: boolean; next?: number; receipt?: string } | undefined;
    for (let attempt = 0; ; attempt++) {
      try { q = await send(0, null); break; } catch (e) {
        if (e instanceof Fatal) { token = undefined; break; }
        if (o.signal?.aborted || attempt >= retries) throw e;
        await wait(Math.min(1000 * 2 ** attempt, 15000));
      }
    }
    if (q?.done) {
      if (!q.receipt) throw new Error('Server tidak mengirim bukti upload.');
      o.onProgress?.(file.size, file.size);
      return q.receipt;
    }
    if (q) { offset = Math.min(Math.max(q.next ?? 0, 0), file.size); o.onProgress?.(offset, file.size); }
  }
  if (!token) await begin();
  let best = offset;
  let stalled = 0;
  while (true) {
    const chunk = await file.slice(offset, Math.min(offset + CHUNK_SIZE, file.size)).arrayBuffer();
    let result: { done: boolean; next?: number; receipt?: string } | undefined;
    for (let attempt = 0; ; attempt++) {
      try {
        result = await send(offset, chunk);
        break;
      } catch (e) {
        if (e instanceof Fatal || o.signal?.aborted || attempt >= retries) throw e;
        await wait(Math.min(1000 * 2 ** attempt, 15000));
        // Koneksi mungkin putus di tengah: tanya Google bagian mana yang sudah diterima.
        try {
          const q = await send(0, null);
          if (q.done) { result = q; break; }
          if (typeof q.next === 'number' && q.next !== offset) { result = q; break; }
        } catch (e2) {
          if (e2 instanceof Fatal) throw e2;
          /* masih bermasalah: lanjut mencoba lagi */
        }
      }
    }
    if (result.done) {
      if (!result.receipt) throw new Error('Server tidak mengirim bukti upload.');
      o.onProgress?.(file.size, file.size);
      return result.receipt;
    }
    const next = result.next ?? offset;
    // Penjaga: bila Google berkali-kali tidak menambah bagian yang diterima, berhenti (jangan mengulang selamanya).
    if (next > best) { best = next; stalled = 0; } else stalled++;
    if (stalled > retries) throw new Error('Upload tidak maju. Coba lagi nanti.');
    offset = next;          // kebenaran ada di Google: lanjut dari bagian yang benar-benar diterima
    o.onProgress?.(offset, file.size);
  }
}

/** Membatalkan file yang sudah terunggah tetapi belum di-Submit. */
export async function removeFromDrive(receipt: string, fetchFn: typeof fetch = fetch): Promise<void> {
  const res = await fetchFn(ENDPOINT, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ receipt }) });
  if (!res.ok) throw new Error(await errorOf(res, 'Gagal menghapus file.'));
}