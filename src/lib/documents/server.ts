// Pembantu sisi-server untuk halaman Dokumen (dipakai halaman + server action). Tidak untuk diimpor dari komponen client.
import type { SupabaseClient } from '@supabase/supabase-js';
import { getDriveAccess, type DriveAccess } from '../google/connection';
import { ago } from '../activity';
import { getDriveMeta, getSheetGrid, getSheetTabs, type DriveMeta } from '../google/api';
import { buildTableView, detectIOTables, gridFromApi, headerTexts, type Grid, type IOModel } from './sheet-model';
import type { GoogleKind } from './link';

/** Akses Drive tanpa melempar error: null + pesan bila belum terhubung / kedaluwarsa. */
export async function tryDriveAccess(sb: SupabaseClient): Promise<{ access: DriveAccess | null; error?: string }> {
  try { return { access: await getDriveAccess(sb) }; }
  catch (e) { return { access: null, error: e instanceof Error ? e.message : 'Google Drive tidak bisa diakses.' }; }
}

/** Memeriksa satu dokumen di Google: info dasar + (untuk Sheets) judul kolom & apakah mode Input & Output bisa dipakai. */
export async function inspectDocument(token: string, kind: GoogleKind, id: string): Promise<{ meta: DriveMeta; headers: string[]; canIO: boolean }> {
  const meta = await getDriveMeta(token, id);
  if (meta.trashed) throw new Error('Dokumen ini ada di sampah Google Drive.');
  if (meta.kind !== kind) throw new Error('Link ini tidak cocok dengan jenis dokumennya di Google. Tempel ulang link dari Google Docs atau Google Sheets.');
  if (kind === 'doc') return { meta, headers: [], canIO: false };
  const { tabs } = await getSheetTabs(token, id);
  if (!tabs[0]) return { meta, headers: [], canIO: false };
  const grid = gridFromApi(await getSheetGrid(token, id, tabs[0].title));
  return { meta, headers: headerTexts(buildTableView(grid)), canIO: detectIOTables(grid).length > 0 };
}

export async function loadSheet(token: string, fileId: string, wantedTab?: string): Promise<{ tabs: string[]; tab: string; grid: Grid }> {
  const { tabs } = await getSheetTabs(token, fileId);
  const tab = tabs.find((t) => t.title === wantedTab)?.title ?? tabs[0]?.title;
  if (!tab) throw new Error('Spreadsheet ini tidak punya tab yang bisa ditampilkan.');
  return { tabs: tabs.map((t) => t.title), tab, grid: gridFromApi(await getSheetGrid(token, fileId, tab)) };
}

export async function sheetProgress(token: string, fileId: string): Promise<IOModel['summary'] | null> {
  const { grid } = await loadSheet(token, fileId);
  const all = detectIOTables(grid).filter((x) => x.hasStatus); if (!all.length) return null;   // tabel Script (tanpa Status) tidak punya "selesai"
  const total = all.reduce((n, x) => n + x.summary.total, 0); const done = all.reduce((n, x) => n + x.summary.done, 0);   // semua tabel di tab (Asset 3D + Asset UI + ...)
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0, counts: [], invalidStatus: all.reduce((n, x) => n + x.summary.invalidStatus, 0) };
}

/** "Diperbarui 10 mnt lalu" / "Kemarin" / "3 hari lalu" */
export function updatedLabel(iso?: string | null): string {
  if (!iso) return '—';
  const a = ago(iso);
  return /mnt|jam|baru/.test(a) ? `Diperbarui ${a}` : a;
}

/** Pesan database (bahasa Inggris, dari RPC) -> kalimat untuk pengguna. */
export function dbMessage(msg: string): string {
  if (/already added by someone/i.test(msg)) return 'Dokumen ini sudah ditambahkan oleh anggota lain.';
  if (/Title is required/i.test(msg)) return 'Nama tampilan wajib diisi (maksimal 200 karakter).';
  if (/Project not found/i.test(msg)) return 'Project tidak ditemukan.';
  if (/Folder name already exists/i.test(msg)) return 'Nama folder itu sudah dipakai.';
  if (/Folder name is required/i.test(msg)) return 'Nama folder wajib diisi (maksimal 60 karakter).';
  if (/Folder not found|File not found|Document not found/i.test(msg)) return 'Data tidak ditemukan.';
  if (/Not allowed/i.test(msg)) return 'Anda tidak punya izin untuk melakukan ini.';
  return msg;
}

export const FOLDER_TONES = ['green', 'orange', 'blue', 'purple', 'gray'] as const;
export type FolderTone = (typeof FOLDER_TONES)[number];
