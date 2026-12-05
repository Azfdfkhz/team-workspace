// Upload bertahap ke Google Drive untuk file BERAPA PUN ukurannya.
//   POST   = mulai: periksa hak, siapkan folder Akar/Project/Tugas, buka sesi di Google, kembalikan "tiket".
//   PUT    = kirim satu potongan (maks 8 MB) memakai tiket. Potongan terakhir menghasilkan "bukti upload".
//   DELETE = batalkan file yang sudah terunggah tetapi belum dipakai (tombol Hapus di daftar upload).
// Browser tidak pernah memegang token Google maupun alamat sesi Google; keduanya tinggal di server.
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isMgr } from '@/lib/auth/session';
import { getDriveAccess } from '@/lib/google/connection';
import { deleteFile, findOrCreateFolder, putChunk, safeName, startResumableUpload, UploadSessionExpired } from '@/lib/google/drive';
import { seal, unseal } from '@/lib/google/seal';
import { MAX_CHUNK } from '@/lib/upload-shared';

export const dynamic = 'force-dynamic';

const SESSION_TTL = 24 * 3600;          // tiket sesi berlaku 1 hari
const RECEIPT_TTL = 7 * 24 * 3600;      // bukti upload berlaku 7 hari
const err = (error: string, status: number) => NextResponse.json({ error }, { status });
const ErrText = (e: unknown) => (e instanceof Error ? e.message : 'Terjadi kesalahan');

const StartBody = z.object({
  taskId: z.string().uuid(),
  name: z.string().min(1).max(255),
  type: z.string().max(200).optional(),
  size: z.number().int().positive().safe(),
});

/** Tipe file dari browser tidak dipercaya: yang bentuknya aneh diganti jenis "biner umum". */
const cleanMime = (t?: string) => (t && /^[\w.+-]+\/[\w.+-]+$/.test(t) ? t : 'application/octet-stream');

async function me() {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  return user ? { sb, user } : null;
}

export async function POST(req: NextRequest) {
  const c = await me(); if (!c) return err('Silakan masuk dulu.', 401);
  const parsed = StartBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err('Data upload tidak valid.', 400);
  const { taskId, name, type, size } = parsed.data;
  const { sb, user } = c;

  // Hak akses dicek database (RLS). Tambahan di sini: hanya PIC tugas atau Management/Leader yang boleh mengunggah.
  const { data: t } = await sb.from('tasks').select('id, title, workspace_id, project_id, projects(name)').eq('id', taskId).maybeSingle();
  if (!t) return err('Tugas tidak ditemukan.', 404);
  const [{ data: m }, { data: a }] = await Promise.all([
    sb.from('workspace_members').select('role').eq('user_id', user.id).eq('status', 'active').eq('workspace_id', (t as any).workspace_id).maybeSingle(),
    sb.from('task_assignees').select('user_id').eq('task_id', taskId).eq('user_id', user.id).maybeSingle(),
  ]);
  if (!(isMgr(m?.role) || a)) return err('Hanya PIC tugas atau Management yang boleh mengunggah file.', 403);

  try {
    const drive = await getDriveAccess(sb);
    if (!drive) return err('Google Drive belum terhubung.', 409);
    const task = t as any;
    const projectName = Array.isArray(task.projects) ? task.projects[0]?.name : task.projects?.name;
    const projectFolder = await findOrCreateFolder(drive.accessToken, {
      name: safeName(projectName, 'Tanpa project'), parentId: drive.rootFolderId, key: 'projectId', value: task.project_id ?? 'none',
    });
    const taskFolder = await findOrCreateFolder(drive.accessToken, {
      name: safeName(task.title, 'Tugas'), parentId: projectFolder, key: 'taskId', value: taskId,
    });
    const mime = cleanMime(type);
    const fileName = safeName(name, 'file', 255);
    const sessionUri = await startResumableUpload(drive.accessToken, { name: fileName, mimeType: mime, size, parentId: taskFolder });
    const token = seal('session', { u: sessionUri, tid: taskId, uid: user.id, n: fileName, m: mime, s: size }, SESSION_TTL);
    return NextResponse.json({ token });
  } catch (e) {
    return err(`Tidak bisa memulai upload ke Google Drive: ${ErrText(e)}`, 502);
  }
}

export async function PUT(req: NextRequest) {
  const c = await me(); if (!c) return err('Silakan masuk dulu.', 401);
  const s = unseal(req.headers.get('x-upload-token') ?? '', 'session');
  if (!s || s.uid !== c.user.id) return err('Tiket upload tidak valid atau sudah kedaluwarsa. Ulangi upload file ini.', 403);

  const start = Number(req.headers.get('x-start'));
  const data = new Uint8Array(await req.arrayBuffer());
  const total = Number(s.s);
  if (!Number.isInteger(start) || start < 0) return err('Posisi potongan tidak valid.', 400);
  if (data.byteLength > MAX_CHUNK) return err('Potongan terlalu besar.', 413);
  if (start + data.byteLength > total) return err('Potongan melebihi ukuran file.', 400);

  try {
    const r = await putChunk(String(s.u), { start, total, data });
    if (!r.done) return NextResponse.json({ done: false, next: Math.min(r.next, total) });
    // Selesai: berikan "bukti upload". Hanya bukti ini yang diterima saat Submit.
    const receipt = seal('receipt', { fid: r.fileId, tid: String(s.tid), uid: c.user.id, n: String(s.n), m: String(s.m), s: total }, RECEIPT_TTL);
    return NextResponse.json({ done: true, receipt });
  } catch (e) {
    return err(ErrText(e), e instanceof UploadSessionExpired ? 410 : 502);
  }
}

export async function DELETE(req: NextRequest) {
  const c = await me(); if (!c) return err('Silakan masuk dulu.', 401);
  const body = await req.json().catch(() => null);
  const r = unseal(String(body?.receipt ?? ''), 'receipt');
  if (!r || r.uid !== c.user.id) return err('Bukti upload tidak valid.', 403);
  const fid = String(r.fid);

  // Jangan hapus file yang sudah dipakai di sebuah submission (mis. bukti lama dipakai ulang).
  const { data: used } = await c.sb.from('attachment_versions').select('id').eq('provider_file_id', fid).limit(1);
  if (used?.length) return err('File ini sudah dipakai di submission dan tidak bisa dihapus dari sini.', 409);

  try {
    const drive = await getDriveAccess(c.sb);
    if (drive) await deleteFile(drive.accessToken, fid);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return err(ErrText(e), 502);
  }
}