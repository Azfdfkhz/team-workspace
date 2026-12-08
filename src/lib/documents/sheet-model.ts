// Mengubah data grid Google Sheets API menjadi (1) tabel untuk tampilan "Tabel" dan
// (2) model "Input & Output": sel PIC / Deadline / Status dikenali otomatis, ringkasan dihitung di sini
// (Sheet tidak punya rumus, jadi website yang menghitung).
import { looksLikeDate } from './dates-id';
import { describeTables, detectTaskTables, matchHeader } from './sheet-tables';

export type Cell = { v: string; link?: string; opts?: string[] | 'range' };
export type Grid = { startRow: number; startCol: number; rows: Cell[][] };

/** sheet = elemen `sheets[i]` dari spreadsheets.get?includeGridData=true. */
export function gridFromApi(sheet: any): Grid {
  const d = sheet?.data?.[0] ?? {};
  const rows: Cell[][] = (d.rowData ?? []).map((r: any) => (r?.values ?? []).map((c: any): Cell => {
    const cond = c?.dataValidation?.condition;
    let opts: Cell['opts'];
    if (cond?.type === 'ONE_OF_LIST') opts = (cond.values ?? []).map((x: any) => String(x?.userEnteredValue ?? '').trim()).filter(Boolean);
    else if (cond?.type === 'ONE_OF_RANGE') opts = 'range';
    const link = typeof c?.hyperlink === 'string' && /^https?:\/\//i.test(c.hyperlink) ? c.hyperlink : undefined;
    return { v: String(c?.formattedValue ?? ''), link, opts };
  }));
  return { startRow: Number(d.startRow ?? 0), startCol: Number(d.startColumn ?? 0), rows };
}

export function colLetter(i: number): string {
  let s = ''; let n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const blank = (c?: Cell) => !c || c.v.trim() === '';
const at = (row: Cell[], abs: number, startCol: number): Cell | undefined => row[abs - startCol];

/* ───────────── Tampilan Tabel ───────────── */
export type TableRow = { row: number; kind: 'title' | 'header' | 'data'; cells: Cell[] };
export type TableView = { cols: { index: number; letter: string }[]; rows: TableRow[]; truncated: boolean; dataCount: number };

export function buildTableView(grid: Grid, maxRows = 500): TableView {
  let min = Infinity; let max = -1;
  for (const r of grid.rows) r.forEach((c, i) => { if (!blank(c)) { min = Math.min(min, i); max = Math.max(max, i); } });
  if (max < 0) return { cols: [], rows: [], truncated: false, dataCount: 0 };
  const cols = Array.from({ length: max - min + 1 }, (_, k) => ({ index: grid.startCol + min + k, letter: colLetter(grid.startCol + min + k) }));
  const rows: TableRow[] = []; let headerSeen = false; let dataCount = 0; let truncated = false;
  grid.rows.forEach((r, ri) => {
    const cells = cols.map((c) => r[c.index - grid.startCol] ?? { v: '' });
    const filled = cells.filter((c) => !blank(c)).length;
    if (!filled) return;
    if (rows.length >= maxRows) { truncated = true; return; }
    let kind: TableRow['kind'] = 'data';
    if (!headerSeen) { if (filled >= 3) { kind = 'header'; headerSeen = true; } else kind = 'title'; }
    else if (matchHeader(r, grid.startCol)) kind = 'header';                       // judul kolom tabel berikutnya
    else if (filled <= 2 && ri > 0 && !(grid.rows[ri - 1] ?? []).some((c) => !blank(c)) && !/^\d+$/.test(cells.find((c) => !blank(c))!.v.trim())) kind = 'title';   // judul tabel berikutnya (mis. "ASSET UI")
    else dataCount++;
    rows.push({ row: grid.startRow + ri + 1, kind, cells });
  });
  return { cols, rows, truncated, dataCount };
}
export const headerTexts = (v: TableView) => (v.rows.find((r) => r.kind === 'header')?.cells ?? []).map((c) => c.v);

/* ───────────── Input & Output ───────────── */
export type Tone = 'ok' | 'progress' | 'todo' | 'other' | 'unset';
export type IORow = { row: number; no: string; name: string; pic: string; deadline: string; status: string; category: string; details: { label: string; value: string }[] };
export type IOModel = {
  title: string;          // nama tabel (mis. "ASSET 3D"); sebuah tab bisa berisi beberapa tabel
  headerRow: number;
  cols: { no: number | null; name: number; pic: number; deadline: number; status: number | null; category: number | null };   // indeks kolom absolut (0 = A)
  rows: IORow[];
  /** true = tabel punya kolom Status (Asset). false = tabel Script: tidak ada Status, yang ada Kategori. */
  hasStatus: boolean;
  nameLabel: string; statusOptions: string[]; picOptions: string[]; statusFromDropdown: boolean;
  categoryOptions: string[]; categoryFromDropdown: boolean;
  ranges: { pic: string; deadline: string; status: string | null; category: string | null };
  summary: { total: number; done: number; percent: number; counts: { label: string; count: number; tone: Tone }[]; invalidStatus: number };
};

export function statusTone(label: string): Tone {
  const s = norm(label);
  if (/^(done|selesai|complete|completed|finished|beres)$/.test(s)) return 'ok';
  if (/^(progres|progress|in progress|on progress|dikerjakan|wip)$/.test(s)) return 'progress';
  if (/^(not started|belum mulai|todo|to do|belum)$/.test(s)) return 'todo';
  return 'other';
}
const RANK: Record<Tone, number> = { ok: 0, progress: 1, todo: 2, other: 3, unset: 4 };

/** Ringkasan Output. Sel kosong DAN sel berisi nilai yang bukan status (mis. tanggal) dihitung sebagai "Belum diisi". */
export function summarizeIO(rows: { status: string }[], statusOptions: string[], fromDropdown: boolean): IOModel['summary'] {
  const known = new Set(statusOptions.map(norm));
  const valid = (s: string) => (fromDropdown ? known.has(norm(s)) : !looksLikeDate(s));
  const counts: { label: string; count: number; tone: Tone }[] = statusOptions
    .map((label) => ({ label, count: rows.filter((x) => norm(x.status) === norm(label)).length, tone: statusTone(label) }))
    .sort((a, b) => RANK[a.tone] - RANK[b.tone]);
  counts.push({ label: 'Belum diisi', count: rows.filter((x) => !x.status || !valid(x.status)).length, tone: 'unset' });
  const done = counts.filter((c) => c.tone === 'ok').reduce((n, c) => n + c.count, 0);
  return { total: rows.length, done, percent: rows.length ? Math.round((done / rows.length) * 100) : 0, counts, invalidStatus: rows.filter((x) => x.status && !valid(x.status)).length };
}

/**
 * Ringkasan tabel TANPA Status (Script): tidak ada "selesai", jadi yang dihitung = baris yang PIC dan Deadline-nya sudah terisi,
 * dan jumlah baris per Kategori. Dipakai website (Sheet tidak punya rumus).
 */
export function summarizeNoStatus(rows: { pic: string; deadline: string; category: string }[], categoryOptions: string[]): IOModel['summary'] {
  const counts: { label: string; count: number; tone: Tone }[] = categoryOptions.map((label) => ({ label, count: rows.filter((x) => norm(x.category) === norm(label)).length, tone: 'other' as Tone }));
  const known = new Set(categoryOptions.map(norm));
  counts.push({ label: 'Belum ada kategori', count: rows.filter((x) => !x.category || !known.has(norm(x.category))).length, tone: 'unset' });
  const done = rows.filter((x) => x.pic && x.deadline).length;
  return { total: rows.length, done, percent: rows.length ? Math.round((done / rows.length) * 100) : 0, counts, invalidStatus: 0 };
}

/** Semua tabel Input & Output di satu tab (tiap tabel butuh kolom PIC, Deadline, dan Status atau Kategori). Baris data tiap tabel berhenti di tabel berikutnya. */
export function detectIOTables(grid: Grid, maxRows = 1000): IOModel[] {
  const sc = grid.startCol;
  const io: { r: number; ci: Record<'pic' | 'deadline' | 'status' | 'category', number> }[] = [];
  for (let r = 0; r < grid.rows.length; r++) {
    const f = { pic: -1, deadline: -1, status: -1, category: -1 };
    grid.rows[r].forEach((c, i) => {
      const t = norm(c.v);
      if (f.pic < 0 && (t === 'pic' || t === 'penanggung jawab' || t === 'assignee')) f.pic = sc + i;
      else if (f.deadline < 0 && (t === 'deadline' || t === 'tenggat' || t === 'due date')) f.deadline = sc + i;
      else if (f.status < 0 && t === 'status') f.status = sc + i;
      else if (f.category < 0 && (t === 'kategori' || t === 'category')) f.category = sc + i;
    });
    // Tabel Asset: PIC + Deadline + Status. Tabel Script: PIC + Deadline + Kategori (tanpa Status).
    if (f.pic >= 0 && f.deadline >= 0 && (f.status >= 0 || f.category >= 0)) io.push({ r, ci: f });
  }
  if (!io.length) return [];
  // Batas tabel: juga hitung tabel yang bukan Input & Output (mis. tabel Script tanpa kolom Status), supaya barisnya tidak ikut terbaca.
  const heads = [...new Set([...io.map((x) => x.r), ...detectTaskTables(grid).map((t) => t.cols.headerRow - 1 - grid.startRow)])].sort((a, b) => a - b);
  const info = describeTables(grid, heads);
  return io.map((x) => { const k = heads.indexOf(x.r); return buildIO(grid, x.r, x.ci, info[k].limit, info[k].title, maxRows); });
}

/** Tabel Input & Output pertama (atau yang bernama `table`). null bila tidak ada. */
export function detectIO(grid: Grid, maxRows = 1000, table?: string | null): IOModel | null {
  const all = detectIOTables(grid, maxRows);
  if (!table) return all[0] ?? null;
  return all.find((x) => norm(x.title) === norm(table)) ?? null;
}

const DETAIL_LABEL: Record<'desc' | 'dod' | 'impl' | 'link', string> = { desc: 'Deskripsi', dod: 'Definition of Done', impl: 'Kebutuhan implementasi', link: 'Link' };

function buildIO(grid: Grid, hr: number, ci: Record<'pic' | 'deadline' | 'status' | 'category', number>, limit: number | null, title: string, maxRows: number): IOModel {
  const sc = grid.startCol; const end = limit === null ? grid.rows.length : limit;
  const head = grid.rows[hr];
  const status = ci.status >= 0 ? ci.status : null; const category = ci.category >= 0 ? ci.category : null;
  const hasStatus = status !== null;
  const used = new Set([ci.pic, ci.deadline, ...(status !== null ? [status] : []), ...(category !== null ? [category] : [])]);
  let no: number | null = null; let name = -1;
  for (let i = 0; i < head.length; i++) {
    const t = norm(head[i].v);
    if (no === null && /^(no|no\.|nomor|#)$/.test(t)) no = sc + i;
    else if (name < 0 && /^(nama|name|judul|item|to ?-?do)\b/.test(t)) name = sc + i;
  }
  if (name < 0) {
    for (let i = 0; i < head.length && name < 0; i++) if (!blank(head[i]) && !used.has(sc + i) && sc + i !== no) name = sc + i;
  }
  if (name < 0) name = Math.max(sc, Math.min(ci.pic, ci.deadline, status ?? ci.pic, category ?? ci.pic) - 1);
  // Kolom keterangan (Deskripsi, Definition of Done, Kebutuhan Implementasi, Link): hanya dibaca, ditampilkan di bawah nama.
  const dm = matchHeader(head, sc);
  const detailCols = (['desc', 'dod', 'impl', 'link'] as const).map((k) => ({ k, col: dm?.[k] ?? null })).filter((x): x is { k: 'desc' | 'dod' | 'impl' | 'link'; col: number } => x.col !== null && x.col !== name);

  const rows: IORow[] = []; let lastValidated = 0;
  for (let r = hr + 1; r < end && rows.length < maxRows; r++) {
    const row = grid.rows[r]; const abs = grid.startRow + r + 1;
    const g = (col: number | null) => (col === null ? '' : (at(row, col, sc)?.v ?? '').trim());
    if (status !== null && at(row, status, sc)?.opts) lastValidated = abs;
    else if (status === null && category !== null && at(row, category, sc)?.opts) lastValidated = abs;
    const o = { no: g(no), name: g(name), pic: g(ci.pic), deadline: g(ci.deadline), status: g(status), category: g(category) };
    if (!o.name && !o.pic && !o.deadline && !o.status && !o.category) continue;
    const details = detailCols.map((x) => ({ label: DETAIL_LABEL[x.k], value: g(x.col) })).filter((x) => x.value);
    rows.push({ row: abs, ...o, details });
  }

  const firstOpts = (col: number | null) => {
    if (col === null) return null;
    for (let r = hr + 1; r < end; r++) { const o = at(grid.rows[r], col, sc)?.opts; if (Array.isArray(o) && o.length) return o; }
    return null;
  };
  const sOpts = firstOpts(status); const cOpts = firstOpts(category);
  const distinct = (vals: string[]) => [...new Set(vals.filter(Boolean))];
  const statusOptions = sOpts ?? distinct(rows.map((x) => x.status).filter((s) => !looksLikeDate(s)));
  const categoryOptions = cOpts ?? distinct(rows.map((x) => x.category));
  const picOptions = (firstOpts(ci.pic) ?? distinct(rows.map((x) => x.pic))).slice().sort((a, b) => a.localeCompare(b, 'id'));

  const last = Math.max(rows.length ? rows[rows.length - 1].row : hr + 2, lastValidated);
  const first = grid.startRow + hr + 2;
  const rng = (col: number | null) => (col === null ? null : `${colLetter(col)}${first}:${colLetter(col)}${last}`);
  return {
    title, headerRow: grid.startRow + hr + 1, cols: { no, name, pic: ci.pic, deadline: ci.deadline, status, category }, rows, hasStatus,
    nameLabel: head[name - sc]?.v.trim() || 'Nama', statusOptions, picOptions, statusFromDropdown: !!sOpts, categoryOptions, categoryFromDropdown: !!cOpts,
    ranges: { pic: rng(ci.pic)!, deadline: rng(ci.deadline)!, status: rng(status), category: rng(category) },
    summary: hasStatus ? summarizeIO(rows, statusOptions, !!sOpts) : summarizeNoStatus(rows, categoryOptions),
  };
}


/* ───────────── Menyimpan perubahan ───────────── */
export type IOField = 'pic' | 'deadline' | 'status' | 'category';
export type IOEdit = { row: number; field: IOField; value: string; from: string };

/** Alamat sel gaya A1, mis. 'Sheet1'!F10. Tanda kutip pada judul tab di-escape. */
export const cellRef = (sheetTitle: string, colIndex: number, row: number) => `'${sheetTitle.replace(/'/g, "''")}'!${colLetter(colIndex)}${row}`;

/** Semua sel yang boleh ditulis oleh Input & Output: hanya PIC / Deadline / Status pada baris data. */
export function allowedCells(io: IOModel): Map<string, { field: IOField; current: string }> {
  const m = new Map<string, { field: IOField; current: string }>();
  for (const r of io.rows) for (const f of ['pic', 'deadline', io.hasStatus ? 'status' : 'category'] as const) m.set(`${r.row}:${f}`, { field: f, current: r[f] });
  return m;
}
