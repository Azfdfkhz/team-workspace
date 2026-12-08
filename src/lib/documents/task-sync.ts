// Sinkron SATU ARAH: aplikasi -> Google Sheets. Tugas yang ditautkan (tabel task_sheet_links) ditulis sebagai satu baris;
// baris itu diperbarui saat tugas diedit, status berubah, atau PIC mengirim hasil. Isi sheet tidak dibaca balik ke aplikasi.
// Fungsi di sini TIDAK PERNAH melempar error: kegagalan Google tidak boleh membatalkan tugas yang sudah tersimpan.
// Pemanggil cukup menampilkan `warningOf(hasil)` sebagai peringatan.
import type { SupabaseClient } from '@supabase/supabase-js';
import { GRID_MAX_ROWS, friendlyGoogleError, getSheetGrid, getSheetTabsInfo, prepareNewRow, writeCells } from '../google/api';
import { gridFromApi } from './sheet-model';
import { buildFieldValues, cleanExtra, columnOptions, findTaskRow, pickTargetRow, resolveTable, splitTabRef, submissionLinks, toCellWrites, TASK_FIELDS, type TaskField, type TaskInfo } from './task-sheet';
import { tryDriveAccess } from './server';

export type SyncResult = { status: 'skipped' } | { status: 'ok'; row: number } | { status: 'error'; error: string };
export const warningOf = (r: SyncResult): string | null => (r.status === 'error' ? r.error : null);
const arr = <T,>(x: T | T[] | null | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);

/** Pesan pembuka untuk peringatan di halaman (tugas tetap tersimpan). */
export const sheetWarning = (error: string) => `Tugas tersimpan, tetapi belum masuk ke Spreadsheet: ${error}`;

export const NEED_HEADERS = 'Kolom di tab ini tidak dikenali. Baris judul harus punya kolom “Nama…” (atau “To do list”) dan minimal satu dari Deskripsi, PIC, Deadline, Status, atau Link.';

/**
 * Tulis/perbarui baris sheet untuk satu tugas.
 * `fields`: kolom yang diperbarui. Baris yang belum pernah dibuat selalu ditulis lengkap.
 */
export async function syncTaskToSheet(sb: SupabaseClient, taskId: string, fields: TaskField[] | 'all' = 'all'): Promise<SyncResult> {
  let accountEmail: string | null = null;
  const fail = async (error: string): Promise<SyncResult> => {
    try { await sb.rpc('record_task_sheet_error', { p_task: taskId, p_error: error }); } catch { /* catatan galat hanya pelengkap */ }
    return { status: 'error', error };
  };
  try {
    const { data: link } = await sb.from('task_sheet_links').select('task_id,tab_title,row_number,row_title,documents(provider_file_id,title)').eq('task_id', taskId).maybeSingle();
    if (!link) return { status: 'skipped' };
    const doc = arr<any>((link as any).documents)[0];
    if (!doc?.provider_file_id) return fail('Dokumen Spreadsheet-nya tidak ada lagi di daftar Dokumen.');

    const { data: t } = await sb.from('tasks').select('id,title,description,status,due_at,task_assignees(profiles!user_id(display_name))').eq('id', taskId).maybeSingle();
    if (!t) return { status: 'skipped' };
    const newRow = (link as any).row_number == null;
    const wanted: TaskField[] = newRow || fields === 'all' ? TASK_FIELDS : fields;

    // Link file: hasil yang DIKIRIM TERAKHIR (diganti bila ada revisi).
    let links: string[] = [];
    if (wanted.includes('link')) {
      const { data: sub } = await sb.from('task_submissions').select('submission_attachments(attachment_versions(provider_file_id,external_url))')
        .eq('task_id', taskId).order('submission_number', { ascending: false }).limit(1).maybeSingle();
      if (sub) {
        const versions = arr<any>((sub as any).submission_attachments).flatMap((x) => arr<any>(x.attachment_versions));
        const base = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');
        links = submissionLinks(versions, base ? `${base}/tasks/${taskId}?tab=submission` : null);
      }
    }
    // Isian khusus tabel (Script: DoD, Kebutuhan Implementasi, Kategori). Dibaca terpisah: bila migrasi 0014 belum dijalankan, sinkron tetap jalan tanpa kolom itu.
    let extra = {};
    try { const { data: ex, error: exErr } = await sb.from('task_sheet_links').select('extra').eq('task_id', taskId).maybeSingle(); if (!exErr) extra = cleanExtra((ex as any)?.extra); } catch { /* kolom belum ada */ }
    const info: TaskInfo = {
      title: String((t as any).title), description: (t as any).description ?? null, status: String((t as any).status), dueAt: (t as any).due_at ?? null,
      pics: arr<any>((t as any).task_assignees).map((a) => a.profiles?.display_name).filter(Boolean), links, extra,
    };

    const { access, error: driveErr } = await tryDriveAccess(sb);
    if (!access) return fail(driveErr ?? 'Google Drive belum terhubung.');
    accountEmail = access.accountEmail;
    const token = access.accessToken; const fileId = String(doc.provider_file_id);

    // tab_title = "Nama Tab" atau, untuk tab yang punya beberapa tabel, "Nama Tab › Nama Tabel".
    const tabs = await getSheetTabsInfo(token, fileId);
    const ref = splitTabRef(String((link as any).tab_title), tabs.map((x) => x.title));
    const tab = tabs.find((x) => x.title === ref.tab);
    if (!tab) return fail(`Tab “${ref.tab}” sudah tidak ada di Spreadsheet “${doc.title}”.`);
    const grid = gridFromApi(await getSheetGrid(token, fileId, tab.title));
    const rt = resolveTable(grid, ref.table);
    if (!rt.table) return fail(ref.table && rt.tables.length ? `Tabel “${ref.table}” tidak ditemukan lagi di tab “${tab.title}” (judulnya diubah?). Tabel yang ada: ${rt.tables.map((x) => x.title).join(', ')}.` : NEED_HEADERS);
    const cols = rt.table.cols; const limit = rt.table.limit;

    let row: number; let no: number | null = null;
    if (newRow) {
      const target = pickTargetRow(grid, cols, limit);
      if (target.row > GRID_MAX_ROWS) return fail(`Tab “${tab.title}” sudah penuh (maksimal ${GRID_MAX_ROWS} baris yang bisa dibaca aplikasi).`);
      row = target.row; no = target.no;
      if (target.appended) await prepareNewRow(token, fileId, tab, row, row - 1 > cols.headerRow ? row - 1 : null, !!target.insert);
    } else {
      const found = findTaskRow(grid, cols, (link as any).row_number, (link as any).row_title ?? info.title, limit);
      if (!found) return fail('Baris tugas ini tidak ditemukan lagi di sheet (judulnya diubah di sheet atau barisnya dihapus).');
      row = found;
    }

    const values = buildFieldValues(cols, info, wanted, { statusOptions: columnOptions(grid, cols, cols.status, limit), picOptions: columnOptions(grid, cols, cols.pic, limit), categoryOptions: columnOptions(grid, cols, cols.category, limit) });
    await writeCells(token, fileId, toCellWrites(tab.title, cols, row, values, no));
    await sb.rpc('record_task_sheet_row', { p_task: taskId, p_row: row, p_title: values.name ?? (link as any).row_title ?? info.title });
    return { status: 'ok', row };
  } catch (e) {
    return fail(friendlyGoogleError(e, accountEmail));
  }
}

/** Beberapa tugas sekaligus (mis. satu tugas dipakai banyak aksi). Berurutan agar tidak menabrak batas laju Google. */
export async function syncTasks(sb: SupabaseClient, ids: string[], fields: TaskField[] | 'all' = 'all'): Promise<SyncResult[]> {
  const out: SyncResult[] = [];
  for (const id of ids) out.push(await syncTaskToSheet(sb, id, fields));
  return out;
}
