import { z } from 'zod';
import { ctx, json, parseQuery, requireMgr, route, uuid } from '@/lib/desktop/http';
import { friendlyGoogleError } from '@/lib/google/api';
import { loadSheet, tryDriveAccess } from '@/lib/documents/server';
import { detectTaskTables, extraSpecs, pickTargetRow, recognizedLabels } from '@/lib/documents/task-sheet';
import { NEED_HEADERS } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';

// Pratinjau tab/kolom/baris tujuan (logika yang sama dengan previewTaskSheet di web). Selalu 200; galat Google ada di `error`.
export const GET = route(async (req) => {
  const c = await ctx(req); requireMgr(c);
  const q = parseQuery(req, z.object({ doc: uuid, tab: z.string().max(100).optional(), table: z.string().max(100).optional() }));
  const { data: d } = await c.sb.from('documents').select('provider_file_id,kind').eq('id', q.doc).maybeSingle();
  if (!d || d.kind !== 'sheet') return json({ ok: false, error: 'Spreadsheet tidak ditemukan di daftar Dokumen.' });
  const { access, error } = await tryDriveAccess(c.sb);
  if (!access) return json({ ok: false, error: error ?? 'Google Drive belum terhubung. Hubungkan dulu di Settings web.' });
  try {
    const s = await loadSheet(access.accessToken, d.provider_file_id, q.tab || undefined);
    const tables = detectTaskTables(s.grid);
    if (!tables.length) return json({ ok: true, tabs: s.tabs, tab: s.tab, tables: [], table: '', ready: false, recognized: [], extras: [], row: null, note: NEED_HEADERS });
    const chosen = tables.find((x) => x.title.trim().toLowerCase() === (q.table ?? '').trim().toLowerCase()) ?? tables[0];
    const t = pickTargetRow(s.grid, chosen.cols, chosen.limit);
    const where = tables.length > 1 ? ` di tabel “${chosen.title}”` : '';
    const note = t.insert ? `Tabel “${chosen.title}” sudah penuh: satu baris baru disisipkan di bawahnya (baris ${t.row}).`
      : t.appended ? `Tugas akan ditambahkan di baris ${t.row} (di bawah data terakhir${where}).` : `Tugas akan mengisi baris kosong pertama${where}: baris ${t.row}.`;
    return json({ ok: true, tabs: s.tabs, tab: s.tab, tables: tables.map((x) => x.title), table: chosen.title, ready: true, recognized: recognizedLabels(chosen.cols), extras: extraSpecs(s.grid, chosen.cols, chosen.limit), row: t.row, note });
  } catch (e) { return json({ ok: false, error: friendlyGoogleError(e, access.accountEmail) }); }
});
