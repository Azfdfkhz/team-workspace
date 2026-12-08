// Mengenali TABEL tugas di satu tab Google Sheets (murni: tanpa jaringan). Satu tab boleh berisi beberapa tabel bertumpuk
// (mis. ASSET 3D, ASSET UI, SCRIPT); dipakai oleh simpan-tugas-ke-sheet dan oleh tampilan Input & Output.
import type { Grid } from './sheet-model';
import type { TaskCols, TaskField } from './task-sheet';

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const PAT: [TaskField | 'no', RegExp][] = [
  ['no', /^(no|no\.|nomor|#)$/],
  ['status', /^status\b/],
  // Kolom khusus tabel Script: Definition Of Done, Kebutuhan Implementasi, Kategori.
  ['dod', /^(definition of done|dod|kriteria (selesai|penerimaan))\b/],
  ['impl', /^(kebutuhan implementasi|implementasi|implementation( notes?)?|kebutuhan)\b/],
  ['category', /^(kategori|category)\b/],
  ['pic', /^(pic|penanggung jawab|assignee)\b/],
  ['deadline', /^(deadline|tenggat|due date|batas waktu)\b/],
  ['desc', /^(deskripsi|description|desc|keterangan|detail|brief)\b/],
  ['link', /^(link|url|tautan)\b/],
  ['name', /^(nama|name|judul|title|tugas|task|item|to ?-?do( list)?)\b/],
];

/** Cocokkan satu baris dengan judul kolom tugas: harus ada kolom Nama + minimal satu kolom lain yang dikenal. */
export function matchHeader(row: Grid['rows'][number], sc: number): Record<string, number | null> | null {
  const f: Record<string, number | null> = { no: null, name: null, desc: null, dod: null, impl: null, pic: null, deadline: null, category: null, status: null, link: null };
  row.forEach((c, i) => {
    const t = norm(c.v); if (!t) return;
    for (const [k, re] of PAT) if (re.test(t)) { if (f[k] === null) f[k] = sc + i; break; }
  });
  const others = (['desc', 'pic', 'deadline', 'status', 'link'] as const).filter((k) => f[k] !== null).length;
  return f.name !== null && others >= 1 ? f : null;
}

export const rowBlank = (grid: Grid, r: number) => !(grid.rows[r] ?? []).some((c) => c.v.trim() !== '');

/** Satu tabel tugas di dalam sebuah tab. `limit` = indeks baris (dalam grid.rows) tempat tabel berikutnya mulai (judulnya, atau judul kolomnya
 *  bila tidak punya judul); null bila ini tabel terakhir. Baris data tabel ini ada di antara baris judul kolom dan `limit`. */
export type TaskTable = { title: string; cols: TaskCols; limit: number | null };

const isTitleText = (cells: string[]) => cells.length > 0 && cells.length <= 2 && !/^\d+$/.test(cells[0]);
const textsOf = (grid: Grid, r: number) => (grid.rows[r] ?? []).map((c) => c.v.trim()).filter(Boolean);

/**
 * Nama + batas tiap tabel, bila baris judul kolomnya ada di `heads` (indeks baris dalam grid.rows, naik).
 * Nama = baris teks (1-2 sel, bukan angka) terdekat di atas judul kolom, paling jauh 3 baris di atasnya (mis. "ASSET 3D");
 * tanpa itu, teks kolom Nama-nya (mis. "To do list"). Judul kembar diberi nomor. `limit` = judul (atau judul kolom) tabel berikutnya.
 */
export function describeTables(grid: Grid, heads: number[]): { title: string; limit: number | null }[] {
  const used = new Map<string, number>();
  return heads.map((h, k) => {
    const floor = k > 0 ? heads[k - 1] : -1;
    let title = '';
    for (let r = h - 1; r > floor && r >= h - 4; r--) {
      const cells = textsOf(grid, r); if (!cells.length) continue;
      if (isTitleText(cells)) title = cells[0];
      break;
    }
    if (!title) {
      const row = grid.rows[h] ?? [];
      title = (row.find((c) => /^(nama|name|judul|title|tugas|task|item|to ?-?do)/.test(norm(c.v)))?.v ?? row.find((c) => c.v.trim() && !/^(no|no\.|nomor|#)$/.test(norm(c.v)))?.v ?? '').trim() || `Tabel ${k + 1}`;
    }
    const n = (used.get(norm(title)) ?? 0) + 1; used.set(norm(title), n);
    if (n > 1) title = `${title} (${n})`;
    let limit: number | null = null;
    if (k + 1 < heads.length) {
      limit = heads[k + 1];
      for (let r = heads[k + 1] - 1; r > h && r >= heads[k + 1] - 4; r--) {
        const cells = textsOf(grid, r); if (!cells.length) continue;
        if (isTitleText(cells)) limit = r;
        break;
      }
    }
    return { title, limit };
  });
}

/** Semua tabel tugas di satu tab, dari atas ke bawah. Sebuah tabel = baris judul kolom (lihat matchHeader). */
export function detectTaskTables(grid: Grid): TaskTable[] {
  const sc = grid.startCol;
  const heads: { r: number; f: Record<string, number | null> }[] = [];
  for (let r = 0; r < grid.rows.length; r++) { const f = matchHeader(grid.rows[r], sc); if (f) heads.push({ r, f }); }
  const d = describeTables(grid, heads.map((h) => h.r));
  return heads.map((h, k) => ({ title: d[k].title, limit: d[k].limit, cols: { headerRow: grid.startRow + h.r + 1, ...h.f } as TaskCols }));
}

/** Pisahkan acuan tab tersimpan "Nama Tab › Nama Tabel". Tab tanpa pemisah = tab biasa (tautan lama tetap jalan). */
export const TABLE_SEP = ' › ';
export const joinTabRef = (tab: string, table?: string | null) => (table ? `${tab}${TABLE_SEP}${table}` : tab);
export function splitTabRef(ref: string, tabTitles: string[]): { tab: string; table: string | null } {
  if (tabTitles.includes(ref)) return { tab: ref, table: null };       // nama tab yang kebetulan memuat pemisah
  const i = ref.lastIndexOf(TABLE_SEP);
  return i < 0 ? { tab: ref, table: null } : { tab: ref.slice(0, i), table: ref.slice(i + TABLE_SEP.length) };
}

/** Pilih tabel menurut nama. Tanpa nama: tabel pertama (perilaku lama). */
export function resolveTable(grid: Grid, tableName: string | null | undefined): { table: TaskTable } | { table: null; tables: TaskTable[] } {
  const tables = detectTaskTables(grid);
  if (!tables.length) return { table: null, tables };
  if (!tableName) return { table: tables[0] };
  const hit = tables.find((t) => norm(t.title) === norm(tableName));
  return hit ? { table: hit } : { table: null, tables };
}

/** Tabel pertama di tab (kompatibel dengan kode lama). */
export function detectTaskColumns(grid: Grid): TaskCols | null { return detectTaskTables(grid)[0]?.cols ?? null; }

