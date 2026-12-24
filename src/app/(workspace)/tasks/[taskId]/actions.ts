'use server';
import { randomUUID } from 'crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireMember } from '@/lib/auth/session';
import { unseal } from '@/lib/google/seal';
import { createAdminClient } from '@/lib/supabase/admin';
import { inputToIso } from '@/lib/datetime';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
import type { TaskField } from '@/lib/documents/task-sheet';
import { linkTaskSheetFromForm } from '@/lib/documents/task-sheet-link';
import type { SupabaseClient } from '@supabase/supabase-js';

const MAX = 10 * 1024 * 1024;
const TYPES: Record<string, string[]> = {
  pdf: ['application/pdf'], png: ['image/png'], jpg: ['image/jpeg'], jpeg: ['image/jpeg'], webp: ['image/webp'], gif: ['image/gif'],
  txt: ['text/plain'], md: ['text/markdown', 'text/plain'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
};
const back = (id: string, error?: string): never => redirect(`/tasks/${id}${error ? `?error=${encodeURIComponent(error)}` : ''}`);
const done = (id: string, error?: { message: string } | null) => { if (error) back(id, error.message); revalidatePath(`/tasks/${id}`); };
/** Seperti `done`, lalu memperbarui baris Spreadsheet bila tugas ini ditautkan ke sheet. Perubahan sudah tersimpan: kegagalan Google hanya jadi peringatan. */
const doneSync = async (sb: SupabaseClient, id: string, error: { message: string } | null | undefined, fields: TaskField[]) => {
  done(id, error);
  const w = warningOf(await syncTaskToSheet(sb, id, fields));
  if (w) redirect(`/tasks/${id}?warn=${encodeURIComponent(`Perubahan tersimpan, tetapi Spreadsheet belum diperbarui: ${w}`)}`);
};

export async function setStatus(id: string, to: string) {
  const { sb } = await requireMember(); await doneSync(sb, id, (await sb.rpc('change_task_status', { p_task: id, p_to: to })).error, ['status']);
}
export async function toggleItem(id: string, itemId: string, value: boolean) {
  const { sb } = await requireMember(); done(id, (await sb.from('task_checklist_items').update({ done: value }).eq('id', itemId)).error);
}
export async function addComment(id: string, fd: FormData) {
  const { sb } = await requireMember();
  const body = String(fd.get('body') ?? '').trim(); if (!body) return back(id, 'Komentar kosong');
  done(id, (await sb.rpc('add_comment', { p_task: id, p_body: body })).error);
}
export async function editComment(id: string, commentId: string, fd: FormData) {
  const { sb } = await requireMember();
  done(id, (await sb.rpc('edit_comment', { p_comment: commentId, p_body: String(fd.get('body') ?? '') })).error);
}
export async function deleteComment(id: string, commentId: string) {
  const { sb } = await requireMember(); done(id, (await sb.rpc('delete_comment', { p_comment: commentId })).error);
}

// ---- Edit tugas, PIC (assignee), arsip, checklist (migration 0005; otorisasi dicek di database) ----
const editSchema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'),
  description: z.string().max(10000, 'Deskripsi terlalu panjang').optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  project: z.string().uuid().optional(),
});
export async function updateTask(id: string, fd: FormData) {
  const p = editSchema.safeParse({ title: fd.get('title'), description: String(fd.get('description') ?? ''), priority: fd.get('priority'), project: fd.get('project') || undefined });
  if (!p.success) return back(id, p.error.issues[0].message);
  const rawDue = String(fd.get('due') ?? '').trim(); const due = inputToIso(rawDue);
  if (rawDue && !due) return back(id, 'Format deadline tidak valid');
  const { sb } = await requireMember();
  await doneSync(sb, id, (await sb.rpc('update_task', { p_task: id, p_title: p.data.title, p_description: p.data.description ?? null, p_priority: p.data.priority, p_due: due, p_project: p.data.project ?? null })).error, ['name', 'desc', 'deadline']);
}
export async function setAssignees(id: string, fd: FormData) {
  const ids = fd.getAll('assignees').map(String);
  if (!ids.every((x) => z.string().uuid().safeParse(x).success)) return back(id, 'PIC tidak valid');
  const { sb } = await requireMember(); await doneSync(sb, id, (await sb.rpc('set_task_assignees', { p_task: id, p_assignees: ids })).error, ['pic', 'status']);
}
export async function setArchived(id: string, archived: boolean) {
  const { sb } = await requireMember(); done(id, (await sb.rpc('set_task_archived', { p_task: id, p_archived: archived })).error);
}
/** Hapus tugas permanen (Leader/Management; dicek di database). Berkas di Storage/Drive tidak ikut dihapus. */
export async function deleteTask(id: string) {
  const { sb } = await requireMember();
  const { error } = await sb.rpc('delete_task', { p_task: id });
  if (error) return back(id, /Not allowed/.test(error.message) ? 'Hanya Leader/Management yang boleh menghapus tugas.' : error.message);
  revalidatePath('/tasks'); revalidatePath('/my-tasks'); revalidatePath('/calendar'); revalidatePath('/');
  redirect('/tasks?deleted=1');
}
export async function addItem(id: string, fd: FormData) {
  const { sb } = await requireMember(); const title = String(fd.get('title') ?? '').trim(); if (!title) return back(id, 'Judul checklist kosong');
  done(id, (await sb.rpc('add_checklist_item', { p_task: id, p_title: title })).error);
}
export async function renameItem(id: string, itemId: string, fd: FormData) {
  const { sb } = await requireMember(); done(id, (await sb.rpc('rename_checklist_item', { p_item: itemId, p_title: String(fd.get('title') ?? '') })).error);
}
export async function deleteItem(id: string, itemId: string) {
  const { sb } = await requireMember(); done(id, (await sb.rpc('delete_checklist_item', { p_item: itemId })).error);
}
export async function review(id: string, submissionId: string, fd: FormData) {
  const { sb } = await requireMember();
  await doneSync(sb, id, (await sb.rpc('review_submission', { p_submission: submissionId, p_decision: fd.get('decision'), p_feedback: String(fd.get('feedback') ?? '') })).error, ['status']);
}
export async function submit(id: string, fd: FormData) {
  const { sb, user, member } = await requireMember();
  const ws = member.workspace_id as string; const versions: string[] = [];
  // Mengembalikan pesan error (atau null bila sukses).
  const addVersion = async (source: string, v: Record<string, unknown>): Promise<string | null> => {
    const a = await sb.from('task_attachments').insert({ workspace_id: ws, task_id: id, uploaded_by: user.id, source_type: source }).select('id').single();
    if (a.error) return a.error.message;
    // Baris Drive ditulis server (RLS menolaknya dari pengguna); ID file sudah dibuktikan lewat "bukti upload".
    const db = source === 'google_drive' ? createAdminClient() : sb;
    const r = await db.from('attachment_versions').insert({ workspace_id: ws, attachment_id: a.data.id, version_number: 1, created_by: user.id, ...v }).select('id').single();
    if (r.error) return r.error.message;
    versions.push(r.data.id);
    return null;
  };

  // 1) Periksa semuanya dulu, sebelum ada yang dicatat.
  // a) File besar yang SUDAH terunggah ke Google Drive dari browser: dibuktikan lewat "bukti upload" bersegel.
  //    Bukti hanya diterima kalau milik pengguna ini dan untuk tugas ini, jadi ID file tidak bisa dikarang.
  const receipts: { fid: string; n: string; m: string; s: number }[] = [];
  for (const raw of fd.getAll('receipt').map(String).filter(Boolean)) {
    const r = unseal(raw, 'receipt');
    if (!r || r.uid !== user.id || r.tid !== id) return back(id, 'Bukti upload tidak valid atau sudah kedaluwarsa. Ulangi upload file.');
    receipts.push({ fid: String(r.fid), n: String(r.n), m: String(r.m), s: Number(r.s) });
  }
  // b) File kecil lewat form biasa (hanya dipakai bila Google Drive belum terhubung) -> Supabase Storage.
  const files = (fd.getAll('files') as File[]).filter((f) => f.size);
  for (const f of files) {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (f.size > MAX) return back(id, `${f.name}: melebihi 10 MB. Hubungkan Google Drive (Settings) untuk file besar.`);
    if (!TYPES[ext]?.includes(f.type)) return back(id, `${f.name}: tipe file tidak diizinkan. Hubungkan Google Drive (Settings) untuk semua jenis file.`);
  }
  const link = String(fd.get('link') ?? '').trim();
  if (link && !z.string().url().regex(/^https?:\/\//).safeParse(link).success) return back(id, 'URL tidak valid');

  // 2) Catat ke database.
  for (const r of receipts) {
    const err = await addVersion('google_drive', { provider_file_id: r.fid, file_name: r.n, mime_type: r.m, file_size: r.s });
    if (err) return back(id, err);
  }
  for (const f of files) {
    const path = `${ws}/${id}/${randomUUID()}-${f.name.replace(/[^\w.\-]/g, '_')}`;
    const up = await sb.storage.from('task-files').upload(path, f, { contentType: f.type });
    if (up.error) return back(id, `Upload gagal: ${up.error.message}`);
    const err = await addVersion('supabase', { storage_path: path, file_name: f.name, mime_type: f.type, file_size: f.size });
    if (err) return back(id, err);
  }
  const text = String(fd.get('text') ?? '').trim();
  if (text) { const err = await addVersion('text', { text_content: text, file_name: 'Teks' }); if (err) return back(id, err); }
  if (link) {
    const err = await addVersion('external_link', { external_url: link, file_name: link });
    if (err) return back(id, err);
  }
  // Hasil terkirim -> status "Direview" + link file terbaru masuk ke kolom Link di Spreadsheet.
  await doneSync(sb, id, (await sb.rpc('submit_for_review', { p_task: id, p_message: String(fd.get('message') ?? ''), p_versions: versions })).error, ['status', 'link']);
}



/** Leader membuka revisi untuk hasil yang ia kirim sendiri (completed -> revision). Dicek di database. */
export async function reviseOwn(id: string) {
  const { sb } = await requireMember();
  await doneSync(sb, id, (await sb.rpc('request_own_revision', { p_task: id, p_note: null })).error, ['status']);
}

/** Tombol "Sinkronkan ulang" di halaman tugas (Leader/Management): tulis ulang baris Spreadsheet dari data aplikasi. */
export async function resyncSheet(id: string) {
  const { sb, member } = await requireMember();
  if (member.role !== 'leader' && member.role !== 'management') return back(id, 'Hanya Leader/Management yang bisa menyinkronkan ulang.');
  const w = warningOf(await syncTaskToSheet(sb, id, 'all'));
  revalidatePath(`/tasks/${id}`);
  if (w) redirect(`/tasks/${id}?warn=${encodeURIComponent(`Spreadsheet belum diperbarui: ${w}`)}`);
}

/** Tombol "Tambahkan ke Spreadsheet" di halaman tugas: untuk tugas yang waktu dibuat lupa disimpan ke sheet (Leader/Management). */
export async function linkSheet(id: string, fd: FormData) {
  const { sb, member } = await requireMember();
  if (member.role !== 'leader' && member.role !== 'management') return back(id, 'Hanya Leader/Management yang bisa menautkan Spreadsheet.');
  if (fd.get('sheet_on') !== '1') redirect(`/tasks/${id}?error=${encodeURIComponent('Nyalakan tombol “Simpan ke Spreadsheet” lalu pilih spreadsheet dan tab-nya.')}&sheet=1`);
  const w = await linkTaskSheetFromForm(sb, id, fd);
  revalidatePath(`/tasks/${id}`);
  if (w) redirect(`/tasks/${id}?warn=${encodeURIComponent(`Spreadsheet belum diperbarui: ${w}`)}`);
  redirect(`/tasks/${id}`);
}
