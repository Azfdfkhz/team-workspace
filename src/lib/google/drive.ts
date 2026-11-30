// Operasi file & folder di Google Drive (REST via fetch, tanpa dependency tambahan).
// Semua fungsi menerima "accessToken" jangka pendek (lihat connection.ts).
import { googleError } from './oauth';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

/** Nama aman untuk folder/file Drive: buang karakter aneh, batasi panjang. */
export function safeName(raw: string | null | undefined, fallback: string, max = 80): string {
  const s = (raw ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return s || fallback;
}

/** Tanda kutip & backslash harus di-escape di dalam query Drive. */
const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/**
 * Cari folder berdasarkan "tanda" (appProperties) di dalam folder induk; kalau belum ada, buat.
 * Pencarian memakai tanda (mis. id tugas), BUKAN nama, jadi tetap ketemu walau judul tugas berubah.
 * Dengan scope drive.file, pencarian hanya melihat folder yang dibuat aplikasi ini.
 */
export async function findOrCreateFolder(
  accessToken: string,
  opts: { name: string; parentId: string; key: string; value: string },
): Promise<string> {
  const query = `mimeType='${FOLDER_MIME}' and trashed=false and '${q(opts.parentId)}' in parents and appProperties has { key='${q(opts.key)}' and value='${q(opts.value)}' }`;
  const found = await fetch(`${DRIVE_API}/files?${new URLSearchParams({ q: query, fields: 'files(id)', pageSize: '1' })}`, {
    headers: auth(accessToken), cache: 'no-store',
  });
  if (!found.ok) throw await googleError(found);
  const id0 = (await found.json())?.files?.[0]?.id;
  if (id0) return String(id0);

  const res = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST', headers: { ...auth(accessToken), 'Content-Type': 'application/json' }, cache: 'no-store',
    body: JSON.stringify({ name: opts.name, mimeType: FOLDER_MIME, parents: [opts.parentId], appProperties: { [opts.key]: opts.value } }),
  });
  if (!res.ok) throw await googleError(res);
  const id = (await res.json())?.id;
  if (!id) throw new Error('Google tidak mengembalikan ID folder.');
  return String(id);
}

/**
 * Membuka "sesi upload bertahap" di Google. Hasilnya alamat sesi (rahasia): siapa pun yang memegangnya
 * bisa mengirim isi file, jadi alamat ini hanya disimpan di server (dibungkus segel, lihat seal.ts).
 */
export async function startResumableUpload(
  accessToken: string,
  opts: { name: string; mimeType: string; size: number; parentId: string },
): Promise<string> {
  const res = await fetch(`${UPLOAD_API}/files?uploadType=resumable&fields=id`, {
    method: 'POST', cache: 'no-store',
    headers: {
      ...auth(accessToken),
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': opts.mimeType,
      'X-Upload-Content-Length': String(opts.size),
    },
    body: JSON.stringify({ name: opts.name, parents: [opts.parentId] }),
  });
  if (!res.ok) throw await googleError(res);
  const loc = res.headers.get('location');
  if (!loc || !loc.startsWith('https://www.googleapis.com/')) throw new Error('Google tidak memberi alamat upload.');
  return loc;
}

export type ChunkResult = { done: false; next: number } | { done: true; fileId: string };

/** Dilempar saat sesi upload sudah tidak berlaku di Google (mis. lewat ±1 minggu). */
export class UploadSessionExpired extends Error {}

async function readUploadResponse(res: Response): Promise<ChunkResult> {
  if (res.status === 308) {
    // 308 = "belum selesai". Header Range = bagian yang SUDAH diterima Google (mis. bytes=0-4194303).
    const m = /bytes=0-(\d+)/.exec(res.headers.get('range') ?? '');
    return { done: false, next: m ? Number(m[1]) + 1 : 0 };
  }
  if (res.status === 200 || res.status === 201) {
    const id = (await res.json())?.id;
    if (!id) throw new Error('Google tidak mengembalikan ID file.');
    return { done: true, fileId: String(id) };
  }
  if (res.status === 404 || res.status === 410) throw new UploadSessionExpired('Sesi upload sudah kedaluwarsa. Ulangi upload file ini.');
  throw await googleError(res);
}

/**
 * Kirim satu potongan file. data kosong = "tanya, bagian mana yang sudah kamu terima?" (untuk melanjutkan upload yang putus).
 * Tidak memakai token login: alamat sesi itu sendiri yang menjadi kuncinya.
 */
export async function putChunk(sessionUri: string, opts: { start: number; total: number; data: Uint8Array }): Promise<ChunkResult> {
  const len = opts.data.byteLength;
  const res = await fetch(sessionUri, {
    method: 'PUT', cache: 'no-store', redirect: 'manual',
    headers: { 'Content-Range': len ? `bytes ${opts.start}-${opts.start + len - 1}/${opts.total}` : `bytes */${opts.total}` },
    body: len ? new Uint8Array(opts.data) : undefined,
  });
  return readUploadResponse(res);
}

/** Hapus file yang baru kita unggah (pembersihan bila langkah berikutnya gagal). Gagal pun tidak melempar error. */
export async function deleteFile(accessToken: string, fileId: string): Promise<void> {
  try {
    await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, { method: 'DELETE', headers: auth(accessToken), cache: 'no-store' });
  } catch { /* abaikan: ini hanya pembersihan */ }
}

/** Ambil isi file dari Drive (respons mentah, belum dibaca: bisa dialirkan ke browser). */
export async function openFile(accessToken: string, fileId: string): Promise<Response> {
  return fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, { headers: auth(accessToken), cache: 'no-store' });
}