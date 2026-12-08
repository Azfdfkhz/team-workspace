'use server';
// Pratinjau untuk kartu "Simpan ke Spreadsheet" di form Buat tugas: tab apa saja yang ada, dan apakah kolomnya dikenali.
import { requireMember, isMgr } from '@/lib/auth/session';
import { friendlyGoogleError } from '@/lib/google/api';
import { loadSheet, tryDriveAccess } from '@/lib/documents/server';
import { detectTaskTables, extraSpecs, pickTargetRow, recognizedLabels, type ExtraSpec } from '@/lib/documents/task-sheet';
import { NEED_HEADERS } from '@/lib/documents/task-sync';

export type SheetPreview =
  | { ok: true; tabs: string[]; tab: string; tables: string[]; table: string; ready: boolean; recognized: string[]; extras: ExtraSpec[]; row: number | null; note: string }
  | { ok: false; error: string };

export async function previewTaskSheet(documentId: string, tab?: string, table?: string): Promise<SheetPreview> {
  const { sb, member } = await requireMember();
  if (!isMgr(member.role)) return { ok: false, error: 'Hanya Leader/Management yang bisa membuat tugas.' };
  const { data: d } = await sb.from('documents').select('provider_file_id,kind').eq('id', String(documentId ?? '')).maybeSingle();
  if (!d || d.kind !== 'sheet') return { ok: false, error: 'Spreadsheet tidak ditemukan di daftar Dokumen.' };
  const { access, error } = await tryDriveAccess(sb);
  if (!access) return { ok: false, error: error ?? 'Google Drive belum terhubung. Hubungkan dulu di Settings.' };
  try {
    const s = await loadSheet(access.accessToken, d.provider_file_id, tab);
    const tables = detectTaskTables(s.grid);
    const names = tables.map((x) => x.title);
    if (!tables.length) return { ok: true, tabs: s.tabs, tab: s.tab, tables: [], table: '', ready: false, recognized: [], extras: [], row: null, note: NEED_HEADERS };
    const chosen = tables.find((x) => x.title.trim().toLowerCase() === (table ?? '').trim().toLowerCase()) ?? tables[0];
    const t = pickTargetRow(s.grid, chosen.cols, chosen.limit);
    const where = tables.length > 1 ? ` di tabel “${chosen.title}”` : '';
    const note = t.insert ? `Tabel “${chosen.title}” sudah penuh: satu baris baru disisipkan di bawahnya (baris ${t.row}); tabel di bawahnya bergeser turun.`
      : t.appended ? `Tugas akan ditambahkan di baris ${t.row} (di bawah data terakhir${where}).` : `Tugas akan mengisi baris kosong pertama${where}: baris ${t.row}.`;
    return { ok: true, tabs: s.tabs, tab: s.tab, tables: names, table: chosen.title, ready: true, recognized: recognizedLabels(chosen.cols), extras: extraSpecs(s.grid, chosen.cols, chosen.limit), row: t.row, note };
  } catch (e) { return { ok: false, error: friendlyGoogleError(e, access.accountEmail) }; }
}
