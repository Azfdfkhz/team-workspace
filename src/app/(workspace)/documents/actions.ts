'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getCtx } from '@/lib/auth/session';
import { friendlyGoogleError, getSheetTabs, getSheetGrid, writeCellValues } from '@/lib/google/api';
import { parseGoogleLink, type GoogleKind } from '@/lib/documents/link';
import { detectDocType } from '@/lib/documents/detect-type';
import { formatDateId, parseDateId } from '@/lib/documents/dates-id';
import { cellRef, colLetter, detectIO, gridFromApi, type IOEdit, type IOField } from '@/lib/documents/sheet-model';
import { FOLDER_TONES, dbMessage, inspectDocument, tryDriveAccess } from '@/lib/documents/server';

async function ctx() { const c = await getCtx(); if (!c.member) redirect('/'); return c; }
const NO_DRIVE = 'Google Drive belum terhubung. Minta Leader menghubungkannya di Settings.';
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/* ───────────── Pop-up "Tambah dokumen" ───────────── */
export type Preview =
  | { ok: true; kind: GoogleKind; title: string; docType: string; canIO: boolean; account: string | null }
  | { ok: false; error: string };

/** Dipanggil saat link ditempel: mengenali jenis, mengambil judul, dan memastikan dokumen sudah dibagikan ke akun Drive tim. */
export async function previewDocument(link: string): Promise<Preview> {
  const { sb } = await ctx();
  const p = parseGoogleLink(String(link ?? ''));
  if (!p) return { ok: false, error: 'Link ini bukan Google Docs atau Google Sheets. Tempel link dari docs.google.com.' };
  const { access, error } = await tryDriveAccess(sb);
  if (!access) return { ok: false, error: error ?? NO_DRIVE };
  try {
    const { meta, headers, canIO } = await inspectDocument(access.accessToken, p.kind, p.id);
    return { ok: true, kind: p.kind, title: meta.name, docType: detectDocType(p.kind, meta.name, headers), canIO, account: access.accountEmail };
  } catch (e) { return { ok: false, error: friendlyGoogleError(e, access.accountEmail) }; }
}

export type AddInput = { link: string; title: string; projectId: string | null; mode: 'view' | 'input_output' };
export async function addDocument(input: AddInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { sb } = await ctx();
  const p = parseGoogleLink(String(input?.link ?? ''));
  if (!p) return { ok: false, error: 'Link ini bukan Google Docs atau Google Sheets.' };
  const { access, error } = await tryDriveAccess(sb);
  if (!access) return { ok: false, error: error ?? NO_DRIVE };
  try {
    // Diperiksa ulang di server: jenis, judul kolom, dan apakah Input & Output memungkinkan tidak dipercaya dari browser.
    const { meta, headers, canIO } = await inspectDocument(access.accessToken, p.kind, p.id);
    const mode = p.kind === 'sheet' && input.mode === 'input_output' ? 'input_output' : 'view';
    if (mode === 'input_output' && !canIO) return { ok: false, error: 'Sheet ini tidak punya kolom PIC, Deadline, dan Status, jadi hanya bisa ditampilkan saja.' };
    const title = String(input.title ?? '').trim() || meta.name;
    const { data, error: e } = await sb.rpc('add_document', {
      p_file_id: p.id, p_kind: p.kind, p_title: title, p_doc_type: detectDocType(p.kind, meta.name, headers),
      p_project: input.projectId || null, p_mode: mode,
    });
    if (e) return { ok: false, error: dbMessage(e.message) };
    await sb.rpc('set_document_meta', { p_id: data, p_at: meta.modifiedTime, p_by: meta.modifiedBy });
    revalidatePath('/documents');
    return { ok: true, id: String(data) };
  } catch (e) { return { ok: false, error: friendlyGoogleError(e, access.accountEmail) }; }
}

/* ───────────── Simpan sel dari Input & Output ───────────── */
export type SaveResult = { ok: true; saved: number } | { ok: false; error: string; conflict?: boolean };
const FIELDS: IOField[] = ['pic', 'deadline', 'status'];

export async function saveSheetEdits(docId: string, tab: string, edits: IOEdit[], table?: string): Promise<SaveResult> {
  const { sb } = await ctx();
  if (!Array.isArray(edits) || !edits.length) return { ok: true, saved: 0 };
  if (edits.length > 300) return { ok: false, error: 'Terlalu banyak perubahan sekaligus (maksimal 300 sel). Simpan sebagian dulu.' };
  const { data: d } = await sb.from('documents').select('id,provider_file_id,kind,view_mode').eq('id', docId).maybeSingle();
  if (!d || d.kind !== 'sheet' || d.view_mode !== 'input_output') return { ok: false, error: 'Dokumen ini tidak memakai mode Input & Output.' };
  const { access, error } = await tryDriveAccess(sb);
  if (!access) return { ok: false, error: error ?? NO_DRIVE };
  try {
    const tabTitle = (await getSheetTabs(access.accessToken, d.provider_file_id)).tabs.find((t) => t.title === tab)?.title;
    if (!tabTitle) return { ok: false, error: 'Tab sheet tidak ditemukan lagi. Muat ulang halaman.' };
    const io = detectIO(gridFromApi(await getSheetGrid(access.accessToken, d.provider_file_id, tabTitle)), 1000, table || null);
    if (!io) return { ok: false, error: table ? `Tabel “${table}” tidak ditemukan lagi di tab ini (judulnya diubah?). Muat ulang halaman.` : 'Kolom PIC, Deadline, dan Status tidak ditemukan lagi di sheet ini.', conflict: !!table };
    const rows = new Map(io.rows.map((r) => [r.row, r]));
    const last = new Map<string, IOEdit>();                        // satu sel = satu perubahan (yang terakhir menang)
    for (const e of edits) {
      if (!Number.isInteger(e?.row) || !FIELDS.includes(e?.field) || typeof e?.value !== 'string' || typeof e?.from !== 'string') return { ok: false, error: 'Data perubahan tidak valid.' };
      last.set(`${e.row}:${e.field}`, e);
    }
    const writes: { range: string; value: string }[] = [];
    for (const e of last.values()) {
      const row = rows.get(e.row);
      if (!row) return { ok: false, error: `Baris ${e.row} sudah tidak ada di sheet. Muat ulang halaman.`, conflict: true };
      const ref = `${colLetter(io.cols[e.field])}${e.row}`;
      if (row[e.field] !== e.from.trim()) return { ok: false, conflict: true, error: `Sel ${ref} sudah diubah orang lain. Muat ulang halaman agar tidak menimpa pekerjaan mereka.` };
      let value = e.value.trim().slice(0, 200);
      if (e.field === 'status' || e.field === 'pic') {
        if (value) {
          const hit = (e.field === 'status' ? io.statusOptions : io.picOptions).find((o) => norm(o) === norm(value));
          if (!hit) return { ok: false, error: `Nilai “${value}” bukan pilihan yang valid untuk sel ${ref}.` };
          value = hit;
        }
      } else if (value) {
        const iso = parseDateId(value);
        if (!iso) return { ok: false, error: `Tanggal “${value}” di sel ${ref} tidak dikenali. Contoh: 10 Juni 2025.` };
        value = formatDateId(iso);
      }
      if (value !== row[e.field]) writes.push({ range: cellRef(tabTitle, io.cols[e.field], e.row), value });
    }
    await writeCellValues(access.accessToken, d.provider_file_id, writes);
    if (writes.length) await sb.rpc('log_document_edit', { p_id: docId, p_cells: writes.length });
    revalidatePath(`/documents/${docId}`);
    return { ok: true, saved: writes.length };
  } catch (e) { return { ok: false, error: friendlyGoogleError(e, access.accountEmail) }; }
}

/* ───────────── Hapus dokumen dari daftar / kelola folder ───────────── */
const back = (fd: FormData, fallback: string) => { const b = String(fd.get('back') ?? ''); return /^\/documents(\/|\?|$)/.test(b) && !b.includes('//') ? b : fallback; };
const withMsg = (path: string, key: 'error' | 'ok', msg: string) => `${path}${path.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(msg)}`;

export async function removeDocumentAction(fd: FormData) {
  const { sb } = await ctx(); const id = String(fd.get('id') ?? '');
  const { error } = await sb.rpc('remove_document', { p_id: id });
  if (error) redirect(withMsg(`/documents/${encodeURIComponent(id)}`, 'error', dbMessage(error.message)));
  revalidatePath('/documents');
  redirect(withMsg('/documents', 'ok', 'Dokumen dihapus dari daftar. Dokumen di Google tidak ikut terhapus.'));
}

export async function createFolderAction(fd: FormData) {
  const { sb } = await ctx();
  const tone = String(fd.get('tone') ?? 'gray');
  const { error } = await sb.rpc('create_folder', { p_name: String(fd.get('name') ?? ''), p_tone: (FOLDER_TONES as readonly string[]).includes(tone) ? tone : 'gray' });
  if (error) redirect(withMsg('/documents', 'error', dbMessage(error.message)));
  revalidatePath('/documents');
  redirect(withMsg('/documents', 'ok', 'Folder dibuat.'));
}

export async function renameFolderAction(fd: FormData) {
  const { sb } = await ctx(); const id = String(fd.get('id') ?? ''); const to = `/documents/folders/${encodeURIComponent(id)}`;
  const { error } = await sb.rpc('rename_folder', { p_id: id, p_name: String(fd.get('name') ?? '') });
  if (error) redirect(withMsg(to, 'error', dbMessage(error.message)));
  revalidatePath('/documents');
  redirect(withMsg(to, 'ok', 'Nama folder diperbarui.'));
}

export async function deleteFolderAction(fd: FormData) {
  const { sb } = await ctx(); const id = String(fd.get('id') ?? '');
  const { error } = await sb.rpc('delete_folder', { p_id: id });
  if (error) redirect(withMsg(`/documents/folders/${encodeURIComponent(id)}`, 'error', dbMessage(error.message)));
  revalidatePath('/documents');
  redirect(withMsg('/documents', 'ok', 'Folder dihapus. File di dalamnya dipindahkan ke “Belum dikelompokkan”.'));
}

export async function moveFileAction(fd: FormData) {
  const { sb } = await ctx(); const to = back(fd, '/documents');
  const folder = String(fd.get('folder') ?? '');
  const { error } = await sb.rpc('move_attachment_to_folder', { p_attachment: String(fd.get('attachment') ?? ''), p_folder: folder || null });
  if (error) redirect(withMsg(to, 'error', dbMessage(error.message)));
  revalidatePath('/documents');
  redirect(withMsg(to, 'ok', 'File dipindahkan.'));
}
