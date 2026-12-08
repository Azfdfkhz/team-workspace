// Menyimpan tugas ke Google Sheets sebagai satu baris (murni: tanpa jaringan, mudah dites).
// Kolom dikenali dari JUDUL kolom di sheet ("Nama Asset", "Deskripsi Asset", "PIC", "Deadline", "Status", "Link Asset", ...).
// Kolom yang tidak dikenal (mis. "Jumlah", "Gambar Referensi Asset") tidak pernah disentuh.
import { formatDateId } from './dates-id';
import { cellRef, type Grid } from './sheet-model';
import { rowBlank } from './sheet-tables';

// Deteksi tabel ada di sheet-tables.ts (dipakai juga oleh tampilan Input & Output); diekspor ulang di sini.
export { detectTaskColumns, detectTaskTables, joinTabRef, resolveTable, splitTabRef, TABLE_SEP, type TaskTable } from './sheet-tables';
import { wibKey } from '../datetime';

export type TaskField = 'name' | 'desc' | 'dod' | 'impl' | 'pic' | 'deadline' | 'category' | 'status' | 'link';
export const TASK_FIELDS: TaskField[] = ['name', 'desc', 'dod', 'impl', 'pic', 'deadline', 'category', 'status', 'link'];
export const FIELD_LABEL: Record<TaskField, string> = { name: 'Nama', desc: 'Deskripsi', dod: 'Definition of Done', impl: 'Kebutuhan implementasi', pic: 'PIC', deadline: 'Deadline', category: 'Kategori', status: 'Status', link: 'Link' };

/** Kolom yang hanya ada di sebagian tabel (mis. tabel Script). Nilainya diisi di form Buat tugas dan disimpan di task_sheet_links.extra. */
export const EXTRA_FIELDS = ['dod', 'impl', 'category'] as const;
export type ExtraField = (typeof EXTRA_FIELDS)[number];
export type ExtraValues = Partial<Record<ExtraField, string>>;
export const EXTRA_MAX = 5000;
export type ExtraSpec = { key: ExtraField; label: string; multiline: boolean; options: string[] | null };

/** Isian tambahan untuk satu tabel: hanya kolom yang ADA di tabel itu (Asset: tidak ada; Script: DoD, Kebutuhan Implementasi, Kategori). */
export function extraSpecs(grid: Grid, cols: TaskCols, limit: number | null = null): ExtraSpec[] {
  return EXTRA_FIELDS.filter((k) => cols[k] !== null).map((k) => ({
    key: k, label: FIELD_LABEL[k], multiline: k !== 'category', options: k === 'category' ? columnOptions(grid, cols, cols[k], limit) : null,
  }));
}

/** Bersihkan isian tambahan dari form / API: hanya kunci yang dikenal, teks dipangkas, yang kosong dibuang. */
export function cleanExtra(raw: unknown): ExtraValues {
  const out: ExtraValues = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of EXTRA_FIELDS) { const v = (raw as Record<string, unknown>)[k]; if (typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, EXTRA_MAX); }
  return out;
}

/** Indeks kolom ABSOLUT (0 = A). null = kolom itu tidak ada di sheet. */
export type TaskCols = { headerRow: number; no: number | null } & Record<TaskField, number | null>;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Judul kolom yang dikenali, untuk pratinjau di form ("Nama, Deskripsi, PIC, ..."). */
export const recognizedLabels = (c: TaskCols) => TASK_FIELDS.filter((k) => c[k] !== null).map((k) => FIELD_LABEL[k]);

const cellText = (grid: Grid, rowIdx: number, abs: number | null) => (abs === null ? '' : (grid.rows[rowIdx]?.[abs - grid.startCol]?.v ?? '').trim());
const headerIdx = (grid: Grid, cols: TaskCols) => cols.headerRow - 1 - grid.startRow;
const mappedCols = (cols: TaskCols) => TASK_FIELDS.map((k) => cols[k]).filter((x): x is number => x !== null);

export type Target = { row: number; appended: boolean; no: number | null; insert?: boolean };

/**
 * Baris tujuan untuk tugas baru: baris kosong pertama di bawah judul kolom (baris yang kolom Nama/Deskripsi/PIC/... kosong,
 * walau kolom "No"-nya sudah terisi 1, 2, 3 seperti template). Bila tidak ada, baris baru di bawah data terakhir.
 * `no` = nomor yang perlu ditulis (null bila kolom No tidak ada atau barisnya sudah bernomor).
 *
 * `limit` (tab dengan beberapa tabel): indeks baris tempat tabel berikutnya mulai. Pencarian tidak boleh melewatinya, dan satu baris
 * kosong pemisah di atasnya dibiarkan. Bila tabel ini penuh, `insert: true` = SISIPKAN satu baris baru di bawah tabel (tabel di bawahnya bergeser).
 */
export function pickTargetRow(grid: Grid, cols: TaskCols, limit: number | null = null): Target {
  const hr = headerIdx(grid, cols); const mapped = mappedCols(cols);
  const spacer = limit !== null && limit - 1 > hr && rowBlank(grid, limit - 1);
  const stop = limit === null ? grid.rows.length : (spacer ? limit - 1 : limit);
  let idx = -1;
  for (let r = hr + 1; r < stop; r++) if (mapped.every((c) => !cellText(grid, r, c))) { idx = r; break; }
  let insert = false;
  const appended = idx < 0;
  if (appended) { idx = limit === null ? Math.max(grid.rows.length, hr + 1) : stop; insert = limit !== null; }
  let no: number | null = null;
  if (cols.no !== null && (insert || !cellText(grid, idx, cols.no))) {   // baris sisipan selalu baru (kosong)
    let max = 0; let used = 0;
    for (let r = hr + 1; r < Math.min(idx, grid.rows.length); r++) {
      const n = /^\d+$/.test(cellText(grid, r, cols.no)) ? Number(cellText(grid, r, cols.no)) : 0;
      if (n > max) max = n;
      if (mapped.some((c) => cellText(grid, r, c))) used++;
    }
    no = (max || used) + 1;
  }
  return { row: grid.startRow + idx + 1, appended, no, ...(insert ? { insert } : {}) };
}

/** Temukan baris tugas ini lagi. Baris tersimpan dipercaya hanya bila isi kolom Nama masih sama dengan judul terakhir yang ditulis;
 *  kalau baris bergeser (ada yang menyisipkan/menghapus baris di sheet), dicari lewat judul — yang terdekat dari baris lama. */
export function findTaskRow(grid: Grid, cols: TaskCols, storedRow: number | null, writtenTitle: string, limit: number | null = null): number | null {
  if (cols.name === null) return null;
  const want = norm(writtenTitle); if (!want) return null;
  const hr = headerIdx(grid, cols);
  const nameAt = (idx: number) => norm(cellText(grid, idx, cols.name));
  if (storedRow) { const i = storedRow - 1 - grid.startRow; if (i > hr && (limit === null || i < limit) && nameAt(i) === want) return storedRow; }
  let best: number | null = null;
  const end = limit === null ? grid.rows.length : limit;
  for (let r = hr + 1; r < end; r++) {
    if (nameAt(r) !== want) continue;
    const abs = grid.startRow + r + 1;
    if (best === null || Math.abs(abs - (storedRow ?? 0)) < Math.abs(best - (storedRow ?? 0))) best = abs;
  }
  return best;
}

/** Pilihan dropdown (validasi data) pada kolom tertentu; null bila kolom itu bukan dropdown berdaftar. */
export function columnOptions(grid: Grid, cols: TaskCols, abs: number | null, limit: number | null = null): string[] | null {
  if (abs === null) return null;
  for (let r = headerIdx(grid, cols) + 1; r < (limit === null ? grid.rows.length : limit); r++) {
    const o = grid.rows[r]?.[abs - grid.startCol]?.opts;
    if (Array.isArray(o) && o.length) return o;
  }
  return null;
}

/* ───────────── Status ───────────── */
export const STATUS_LABEL: Record<string, string> = {
  not_started: 'Belum mulai', todo: 'To do', in_progress: 'Dikerjakan', in_review: 'Direview', revision: 'Revisi', completed: 'Selesai', cancelled: 'Dibatalkan',
};
const NOT_YET = /^(belum mulai|belum dimulai|not started|to ?do|belum)$/;
const WORKING = /^(dikerjakan|sedang dikerjakan|progres|progress|in progress|on progress|on ?going|wip)$/;
const STATUS_PAT: Record<string, RegExp[]> = {
  not_started: [NOT_YET], todo: [NOT_YET], in_progress: [WORKING],
  in_review: [/^(direview|di ?-?review|review|in review|menunggu review|sedang direview)$/],
  revision: [/^(revisi|revision|perlu revisi|direvisi)$/, WORKING],      // sheet tanpa "Revisi": tugas kembali "Dikerjakan"
  completed: [/^(selesai|done|completed|complete|finished|beres)$/],
  cancelled: [/^(batal|dibatalkan|cancelled|canceled)$/],
};

/** Nilai sel Status untuk status tugas. Bila sheet punya dropdown, hanya pilihan yang cocok yang dipakai (null = biarkan sel apa adanya). */
export function sheetStatusValue(status: string, options: string[] | null): string | null {
  if (!options) return STATUS_LABEL[status] ?? null;
  for (const re of STATUS_PAT[status] ?? []) { const hit = options.find((o) => re.test(norm(o))); if (hit) return hit; }
  return null;
}

/* ───────────── Isi baris ───────────── */
export type TaskInfo = { title: string; description: string | null; status: string; dueAt: string | null; pics: string[]; links: string[]; extra?: ExtraValues };
export type FieldValues = Partial<Record<TaskField, string>>;

/** Nilai tiap kolom untuk `fields`. Kolom yang tidak ada di sheet, atau yang tidak punya nilai pasti (status tanpa padanan, link kosong), dilewati. */
export function buildFieldValues(cols: TaskCols, info: TaskInfo, fields: TaskField[], o: { statusOptions: string[] | null; picOptions: string[] | null; categoryOptions?: string[] | null }): FieldValues {
  const out: FieldValues = {};
  for (const f of fields) {
    if (cols[f] === null) continue;
    if (f === 'name') out.name = info.title.trim().slice(0, 200);
    else if (f === 'desc') out.desc = (info.description ?? '').trim().slice(0, 10000);
    else if (f === 'pic') out.pic = info.pics.map((p) => o.picOptions?.find((x) => norm(x) === norm(p)) ?? p).join(', ');
    else if (f === 'deadline') out.deadline = info.dueAt ? formatDateId(wibKey(info.dueAt)) : '';
    else if (f === 'status') { const v = sheetStatusValue(info.status, o.statusOptions); if (v !== null) out.status = v; }
    else if (f === 'link') { if (info.links.length) out.link = info.links.join('\n'); }
    else if (f === 'dod' || f === 'impl') { const v = info.extra?.[f]; if (v) out[f] = v; }      // kolom khusus Script: hanya ditulis bila ada isinya (sel yang sudah diisi di sheet tidak dikosongkan)
    else if (f === 'category') {
      const v = info.extra?.category; if (!v) continue;
      if (!o.categoryOptions?.length) out.category = v;
      else { const hit = o.categoryOptions.find((x) => norm(x) === norm(v)); if (hit) out.category = hit; }   // dropdown: hanya pilihan yang cocok
    }
  }
  return out;
}

export type CellWrite = { range: string; value: string | number };
export function toCellWrites(tab: string, cols: TaskCols, row: number, values: FieldValues, no: number | null): CellWrite[] {
  const w: CellWrite[] = [];
  if (no !== null && cols.no !== null) w.push({ range: cellRef(tab, cols.no, row), value: no });
  for (const f of TASK_FIELDS) { const v = values[f]; const c = cols[f]; if (v !== undefined && c !== null) w.push({ range: cellRef(tab, c, row), value: v }); }
  return w;
}

/** Link file untuk satu pengiriman hasil. Drive/URL luar dipakai langsung; teks & file kecil (Supabase) diarahkan ke halaman tugas. */
export function submissionLinks(versions: { provider_file_id?: string | null; external_url?: string | null }[], taskUrl: string | null): string[] {
  const out: string[] = [];
  for (const v of versions) {
    if (v.provider_file_id && /^[A-Za-z0-9_-]+$/.test(v.provider_file_id)) out.push(`https://drive.google.com/file/d/${v.provider_file_id}/view`);
    else if (v.external_url && /^https?:\/\//i.test(v.external_url)) out.push(v.external_url);
  }
  if (!out.length && versions.length && taskUrl) out.push(taskUrl);
  return [...new Set(out)];
}
