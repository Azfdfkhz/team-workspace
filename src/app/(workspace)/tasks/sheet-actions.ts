'use server';
// Pratinjau untuk kartu "Simpan ke Spreadsheet" di form Buat tugas: tab apa saja yang ada, dan apakah kolomnya dikenali.
import { requireMember, isMgr } from '@/lib/auth/session';
import { friendlyGoogleError } from '@/lib/google/api';
import { loadSheet, tryDriveAccess } from '@/lib/documents/server';
import { detectTaskColumns, pickTargetRow, recognizedLabels } from '@/lib/documents/task-sheet';
import { NEED_HEADERS } from '@/lib/documents/task-sync';

export type SheetPreview =
  | { ok: true; tabs: string[]; tab: string; ready: boolean; recognized: string[]; row: number | null; note: string }
  | { ok: false; error: string };

export async function previewTaskSheet(documentId: string, tab?: string): Promise<SheetPreview> {
  const { sb, member } = await requireMember();
  if (!isMgr(member.role)) return { ok: false, error: 'Hanya Leader/Management yang bisa membuat tugas.' };
  const { data: d } = await sb.from('documents').select('provider_file_id,kind').eq('id', String(documentId ?? '')).maybeSingle();
  if (!d || d.kind !== 'sheet') return { ok: false, error: 'Spreadsheet tidak ditemukan di daftar Dokumen.' };
  const { access, error } = await tryDriveAccess(sb);
  if (!access) return { ok: false, error: error ?? 'Google Drive belum terhubung. Hubungkan dulu di Settings.' };
  try {
    const s = await loadSheet(access.accessToken, d.provider_file_id, tab);
    const cols = detectTaskColumns(s.grid);
    if (!cols) return { ok: true, tabs: s.tabs, tab: s.tab, ready: false, recognized: [], row: null, note: NEED_HEADERS };
    const t = pickTargetRow(s.grid, cols);
    return { ok: true, tabs: s.tabs, tab: s.tab, ready: true, recognized: recognizedLabels(cols), row: t.row,
      note: t.appended ? `Tugas akan ditambahkan di baris ${t.row} (di bawah data terakhir).` : `Tugas akan mengisi baris kosong pertama: baris ${t.row}.` };
  } catch (e) { return { ok: false, error: friendlyGoogleError(e, access.accountEmail) }; }
}
