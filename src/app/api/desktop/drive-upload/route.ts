// Upload bertahap ke Google Drive untuk aplikasi desktop — file BERAPA PUN ukurannya (tanpa batas 10 MB Supabase Storage).
// Sama dengan /api/drive/upload milik website, tetapi memakai Bearer token desktop (bukan cookie):
//   POST = mulai: periksa hak (PIC / Management), siapkan folder Akar/Project/Tugas, buka sesi di Google, kembalikan "tiket" bersegel.
//   PUT  = kirim satu potongan (maks 8 MB, desktop memakai 4 MB) dengan tiket. Potongan terakhir menghasilkan "bukti upload".
//          Body kosong = tanya bagian mana yang sudah diterima Google (melanjutkan upload yang putus).
// Setelah selesai, desktop memanggil POST /api/desktop/drive-upload/complete dengan bukti itu untuk mencatat lampiran.
// Token Google dan alamat sesi Google tidak pernah keluar dari server.
import { z } from 'zod';
import { ApiError, MIME_BY_EXT, anonClient, ctx, extOf, isMgr, json, parseBody, route } from '@/lib/desktop/http';
import { getDriveAccess } from '@/lib/google/connection';
import { findOrCreateFolder, putChunk, safeName, startResumableUpload, UploadSessionExpired } from '@/lib/google/drive';
import { seal, unseal } from '@/lib/google/seal';
import { MAX_CHUNK } from '@/lib/upload-shared';
export const dynamic = 'force-dynamic';

const SESSION_TTL = 24 * 3600;
const RECEIPT_TTL = 7 * 24 * 3600;
const cleanMime = (t?: string) => (t && /^[\w.+-]+\/[\w.+-]+$/.test(t) ? t : 'application/octet-stream');

export const POST = route(async (req) => {
  const c = await ctx(req);
  const b = await parseBody(req, z.object({
    task_id: z.string().uuid(), file_name: z.string().min(1).max(255), file_size: z.number().int().positive().safe(), mime_type: z.string().max(200).optional(),
  }));
  // RLS: tugas yang tidak boleh dilihat pengguna tidak terbaca. Tambahan: hanya PIC atau Management/Leader yang boleh mengunggah.
  const { data: t } = await c.sb.from('tasks').select('id, title, workspace_id, project_id, projects(name)').eq('id', b.task_id).maybeSingle();
  if (!t) throw new ApiError(404, 'not_found', 'Tugas tidak ditemukan.');
  const { data: a } = await c.sb.from('task_assignees').select('user_id').eq('task_id', b.task_id).eq('user_id', c.user.id).maybeSingle();
  if (!(isMgr(c.role) || a)) throw new ApiError(403, 'forbidden', 'Hanya PIC tugas atau Management yang boleh mengunggah file.');

  let drive;
  try { drive = await getDriveAccess(c.sb); } catch (e) { throw new ApiError(502, 'drive_error', e instanceof Error ? e.message : 'Google Drive bermasalah.'); }
  if (!drive) throw new ApiError(409, 'drive_not_connected', 'Google Drive belum terhubung. Minta Leader menghubungkannya di Settings.');
  try {
    const task = t as any;
    const projectName = Array.isArray(task.projects) ? task.projects[0]?.name : task.projects?.name;
    const projectFolder = await findOrCreateFolder(drive.accessToken, { name: safeName(projectName, 'Tanpa project'), parentId: drive.rootFolderId, key: 'projectId', value: task.project_id ?? 'none' });
    const taskFolder = await findOrCreateFolder(drive.accessToken, { name: safeName(task.title, 'Tugas'), parentId: projectFolder, key: 'taskId', value: b.task_id });
    const mime = cleanMime(b.mime_type ?? MIME_BY_EXT[extOf(b.file_name)]);
    const fileName = safeName(b.file_name, 'file', 255);
    const sessionUri = await startResumableUpload(drive.accessToken, { name: fileName, mimeType: mime, size: b.file_size, parentId: taskFolder });
    const token = seal('session', { u: sessionUri, tid: b.task_id, uid: c.user.id, n: fileName, m: mime, s: b.file_size }, SESSION_TTL);
    return json({ token });
  } catch (e) {
    throw new ApiError(502, 'drive_error', `Tidak bisa memulai upload ke Google Drive: ${e instanceof Error ? e.message : 'terjadi kesalahan'}`);
  }
});

/** Potongan sering datang (tiap 4 MB): cukup verifikasi token pengguna, tanpa membaca keanggotaan workspace lagi. Hak sudah dicek saat POST dan terikat di tiket. */
async function userId(req: Request): Promise<string> {
  const token = /^Bearer (.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) throw new ApiError(401, 'unauthorized', 'Sesi tidak valid. Silakan masuk kembali.');
  const { data, error } = await anonClient(token).auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'unauthorized', 'Sesi kedaluwarsa. Silakan masuk kembali.');
  return data.user.id;
}

export const PUT = route(async (req) => {
  const uid = await userId(req);
  const s = unseal(req.headers.get('x-upload-token') ?? '', 'session');
  if (!s || s.uid !== uid) throw new ApiError(403, 'forbidden', 'Tiket upload tidak valid atau sudah kedaluwarsa. Ulangi upload file ini.');
  const start = Number(req.headers.get('x-start'));
  const data = new Uint8Array(await req.arrayBuffer());
  const total = Number(s.s);
  if (!Number.isInteger(start) || start < 0) throw new ApiError(422, 'validation', 'Posisi potongan tidak valid.');
  if (data.byteLength > MAX_CHUNK) throw new ApiError(413, 'validation', 'Potongan terlalu besar.');
  if (start + data.byteLength > total) throw new ApiError(422, 'validation', 'Potongan melebihi ukuran file.');
  try {
    const r = await putChunk(String(s.u), { start, total, data });
    if (!r.done) return json({ done: false, next: Math.min(r.next, total) });
    const receipt = seal('receipt', { fid: r.fileId, tid: String(s.tid), uid, n: String(s.n), m: String(s.m), s: total }, RECEIPT_TTL);
    return json({ done: true, receipt });
  } catch (e) {
    if (e instanceof UploadSessionExpired) throw new ApiError(410, 'expired', e.message);
    throw new ApiError(502, 'drive_error', e instanceof Error ? e.message : 'Upload ke Google Drive gagal.');
  }
});
