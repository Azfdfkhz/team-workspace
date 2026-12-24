// Membuka folder Google Drive milik sebuah tugas (dibuat otomatis kalau belum ada), langsung di tab baru.
// Dipakai untuk file yang sangat besar atau satu folder penuh: pengguna tinggal menyeret file di Drive.
// Yang menentukan siapa boleh membuka isi folder adalah izin Google Drive-nya sendiri (lihat catatan README).
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isMgr } from '@/lib/auth/session';
import { getDriveAccess } from '@/lib/google/connection';
import { findOrCreateFolder, safeName } from '@/lib/google/drive';

export const dynamic = 'force-dynamic';

const text = (msg: string, status: number) => new NextResponse(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function GET(req: NextRequest, props: { params: Promise<{ taskId: string }> }) {
  const params = await props.params;
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(req.nextUrl.pathname)}`, req.url));
  if (!z.string().uuid().safeParse(params.taskId).success) return text('Tugas tidak ditemukan.', 404);

  // RLS: tugas yang tidak boleh dilihat pengguna tidak akan terbaca.
  const { data: t } = await sb.from('tasks').select('id, title, workspace_id, project_id, projects(name)').eq('id', params.taskId).maybeSingle();
  if (!t) return text('Tugas tidak ditemukan.', 404);
  const [{ data: m }, { data: a }] = await Promise.all([
    sb.from('workspace_members').select('role').eq('user_id', user.id).eq('status', 'active').eq('workspace_id', (t as any).workspace_id).maybeSingle(),
    sb.from('task_assignees').select('user_id').eq('task_id', params.taskId).eq('user_id', user.id).maybeSingle(),
  ]);
  if (!(isMgr(m?.role) || a)) return text('Hanya PIC tugas atau Management yang boleh membuka folder ini.', 403);

  try {
    const drive = await getDriveAccess(sb);
    if (!drive) return text('Google Drive belum terhubung. Minta Leader menghubungkannya di Settings.', 409);
    const task = t as any;
    const projectName = Array.isArray(task.projects) ? task.projects[0]?.name : task.projects?.name;
    const projectFolder = await findOrCreateFolder(drive.accessToken, {
      name: safeName(projectName, 'Tanpa project'), parentId: drive.rootFolderId, key: 'projectId', value: task.project_id ?? 'none',
    });
    const taskFolder = await findOrCreateFolder(drive.accessToken, {
      name: safeName(task.title, 'Tugas'), parentId: projectFolder, key: 'taskId', value: params.taskId,
    });
    return NextResponse.redirect(`https://drive.google.com/drive/folders/${encodeURIComponent(taskFolder)}`);
  } catch (e) {
    return text(`Tidak bisa membuka folder Google Drive: ${e instanceof Error ? e.message : 'terjadi kesalahan'}`, 502);
  }
}