import { describe, it, expect } from 'vitest';
import type { Cell, Grid } from '../../src/lib/documents/sheet-model';
import { buildFieldValues, columnOptions, detectTaskColumns, detectTaskTables, findTaskRow, joinTabRef, pickTargetRow, recognizedLabels, resolveTable, sheetStatusValue, splitTabRef, submissionLinks, toCellWrites } from '../../src/lib/documents/task-sheet';

const OPTS = ['Belum mulai', 'Dikerjakan', 'Direview', 'Selesai'];
const c = (v = '', opts?: string[]): Cell => ({ v, opts });
const HEADER = ['No', 'Nama Asset', 'Deskripsi Asset', 'Jumlah', 'Gambar Referensi Asset', 'PIC', 'Deadline', 'Status', 'Link Asset'];

/** Meniru sheet "ASSET GAME": judul di baris 6, judul kolom di baris 8, lalu baris 9.. sudah bernomor tapi kosong, status berupa dropdown. */
function assetGame(filled = 0, numbered = 11): Grid {
  const rows: Cell[][] = [[], [], [], [], [], [c('ASSET GAME')], [], HEADER.map((h) => c(h))];
  for (let i = 1; i <= numbered; i++) {
    const r = Array.from({ length: 9 }, () => c());
    r[0] = c(String(i)); r[7] = c('', OPTS);
    if (i <= filled) { r[1] = c(`Asset ${i}`); r[5] = c('Azmi'); }
    rows.push(r);
  }
  return { startRow: 0, startCol: 0, rows };
}

describe('kolom sheet tugas', () => {
  it('mengenali kolom format Asset Game dan mengabaikan "Jumlah" & "Gambar Referensi"', () => {
    const cols = detectTaskColumns(assetGame())!;
    expect(cols).toMatchObject({ headerRow: 8, no: 0, name: 1, desc: 2, pic: 5, deadline: 6, status: 7, link: 8 });
    expect(recognizedLabels(cols)).toEqual(['Nama', 'Deskripsi', 'PIC', 'Deadline', 'Status', 'Link']);
  });
  it('menolak sheet tanpa kolom Nama atau tanpa kolom pendamping', () => {
    expect(detectTaskColumns({ startRow: 0, startCol: 0, rows: [[c('Foo'), c('Bar'), c('Status')]] })).toBeNull();
    expect(detectTaskColumns({ startRow: 0, startCol: 0, rows: [[c('Nama'), c('Umur')]] })).toBeNull();
    expect(detectTaskColumns({ startRow: 0, startCol: 0, rows: [] })).toBeNull();
  });
  it('mengenali judul bahasa Inggris & kolom tidak berurutan', () => {
    const g: Grid = { startRow: 0, startCol: 0, rows: [[c('Status'), c('Task name'), c('Due date'), c('Assignee'), c('Description'), c('URL')]] };
    expect(detectTaskColumns(g)).toMatchObject({ status: 0, name: 1, deadline: 2, pic: 3, desc: 4, link: 5, no: null });
  });
});

describe('memilih baris tujuan', () => {
  it('mengisi baris kosong pertama walau kolom No sudah terisi (template)', () => {
    const g = assetGame(); expect(pickTargetRow(g, detectTaskColumns(g)!)).toEqual({ row: 9, appended: false, no: null });
  });
  it('lanjut ke baris kosong berikutnya setelah sebagian terisi', () => {
    const g = assetGame(3); expect(pickTargetRow(g, detectTaskColumns(g)!)).toEqual({ row: 12, appended: false, no: null });
  });
  it('menambah baris baru di bawah data terakhir dengan nomor lanjutan (No 12 setelah 11)', () => {
    const g = assetGame(11); expect(pickTargetRow(g, detectTaskColumns(g)!)).toEqual({ row: 20, appended: true, no: 12 });
  });
  it('sheet tanpa baris bernomor: baris pertama No 1, lalu berlanjut', () => {
    const g = assetGame(0, 0); expect(pickTargetRow(g, detectTaskColumns(g)!)).toEqual({ row: 9, appended: true, no: 1 });
    const g2 = assetGame(2, 2); expect(pickTargetRow(g2, detectTaskColumns(g2)!)).toEqual({ row: 11, appended: true, no: 3 });
  });
});

describe('menemukan baris tugas lagi', () => {
  const g = assetGame(5); const cols = detectTaskColumns(g)!;
  it('memakai baris tersimpan bila judulnya masih cocok', () => expect(findTaskRow(g, cols, 11, 'asset 3')).toBe(11));
  it('mencari lewat judul bila baris bergeser', () => expect(findTaskRow(g, cols, 20, 'Asset 2')).toBe(10));
  it('null bila judul tidak ada lagi', () => expect(findTaskRow(g, cols, 11, 'Hilang')).toBeNull());
});

describe('status', () => {
  it('mencocokkan pilihan dropdown', () => {
    expect(sheetStatusValue('in_progress', OPTS)).toBe('Dikerjakan');
    expect(sheetStatusValue('in_review', OPTS)).toBe('Direview');
    expect(sheetStatusValue('completed', OPTS)).toBe('Selesai');
    expect(sheetStatusValue('todo', OPTS)).toBe('Belum mulai');
  });
  it('pilihan yang tidak cocok dibiarkan (null); revisi kembali ke Dikerjakan', () => {
    expect(sheetStatusValue('cancelled', OPTS)).toBeNull();
    expect(sheetStatusValue('revision', OPTS)).toBe('Dikerjakan');
    expect(sheetStatusValue('in_review', ['Todo', 'Done'])).toBeNull();
    expect(sheetStatusValue('completed', ['Todo', 'Done'])).toBe('Done');
  });
  it('tanpa dropdown: label aplikasi', () => expect(sheetStatusValue('in_review', null)).toBe('Direview'));
  it('opsi dropdown dibaca dari sheet', () => { const g = assetGame(); expect(columnOptions(g, detectTaskColumns(g)!, 7)).toEqual(OPTS); });
});

describe('isi baris', () => {
  const g = assetGame(); const cols = detectTaskColumns(g)!;
  const info = { title: ' Model karakter ', description: 'Low poly\nrigged', status: 'todo', dueAt: '2026-12-10T10:00:00.000Z', pics: ['Azmi', 'Budi'], links: [] };
  const values = buildFieldValues(cols, info, ['name', 'desc', 'pic', 'deadline', 'status', 'link'], { statusOptions: OPTS, picOptions: null });
  it('menyusun nilai tiap kolom (deadline WIB, PIC digabung, link kosong dilewati)', () => {
    expect(values).toEqual({ name: 'Model karakter', desc: 'Low poly\nrigged', pic: 'Azmi, Budi', deadline: '10 Desember 2026', status: 'Belum mulai' });
  });
  it('deadline lewat tengah malam WIB memakai tanggal WIB', () => {
    expect(buildFieldValues(cols, { ...info, dueAt: '2026-12-10T18:30:00.000Z' }, ['deadline'], { statusOptions: null, picOptions: null }).deadline).toBe('11 Desember 2026');
  });
  it('alamat sel + nomor sebagai angka; kolom tak dikenal tidak ditulis', () => {
    const w = toCellWrites('Sheet1', cols, 9, values, 12);
    expect(w[0]).toEqual({ range: "'Sheet1'!A9", value: 12 });
    expect(w.map((x) => x.range)).toEqual(["'Sheet1'!A9", "'Sheet1'!B9", "'Sheet1'!C9", "'Sheet1'!F9", "'Sheet1'!G9", "'Sheet1'!H9"]);
  });
  it('hanya kolom yang diminta; link diganti bila ada', () => {
    const v = buildFieldValues(cols, { ...info, status: 'in_review', links: ['https://drive.google.com/file/d/abc/view'] }, ['status', 'link'], { statusOptions: OPTS, picOptions: null });
    expect(v).toEqual({ status: 'Direview', link: 'https://drive.google.com/file/d/abc/view' });
  });
  it('PIC mengikuti penulisan di dropdown PIC', () => {
    expect(buildFieldValues(cols, info, ['pic'], { statusOptions: null, picOptions: ['AZMI', 'Budi'] }).pic).toBe('AZMI, Budi');
  });
});

describe('link file', () => {
  it('Drive -> link lihat file; URL luar apa adanya; teks saja -> halaman tugas', () => {
    expect(submissionLinks([{ provider_file_id: 'AbC_1-x' }, { external_url: 'https://figma.com/x' }], 'https://app/t')).toEqual(['https://drive.google.com/file/d/AbC_1-x/view', 'https://figma.com/x']);
    expect(submissionLinks([{}], 'https://app/t')).toEqual(['https://app/t']);
    expect(submissionLinks([], 'https://app/t')).toEqual([]);
    expect(submissionLinks([{ external_url: 'javascript:alert(1)' }], null)).toEqual([]);
  });
});

/* ───────────── Beberapa tabel dalam satu tab ───────────── */
const SCRIPT_HEADER = ['No', 'Nama Script', 'Deskripsi Script', 'Definition Of Done', 'Kebutuhan Implementasi', 'PIC', 'Deadline', 'Status', 'Link Script'];
const blankRow = () => Array.from({ length: 9 }, () => c());
const numbered = (n: number, filled = 0, statusOpts = OPTS): Cell[][] => Array.from({ length: n }, (_, i) => {
  const r = blankRow(); r[0] = c(String(i + 1)); r[7] = c('', statusOpts);
  if (i < filled) { r[1] = c(`Isi ${i + 1}`); r[5] = c('Azmi'); }
  return r;
});
/** Tiga tabel bertumpuk: ASSET 3D, ASSET UI, SCRIPT, masing-masing dengan judul, 2 baris pemisah, dan n baris bernomor. */
function threeTables(n = 5, filled: [number, number, number] = [0, 0, 0]): Grid {
  const rows: Cell[][] = [];
  const block = (title: string, header: string[], f: number, opts: string[]) => {
    rows.push([c(title)], header.map((h) => c(h)), ...numbered(n, f, opts), blankRow(), blankRow());
  };
  block('ASSET 3D', HEADER, filled[0], OPTS); block('ASSET UI', HEADER, filled[1], ['Todo', 'Done']); block('SCRIPT', SCRIPT_HEADER, filled[2], OPTS);
  return { startRow: 0, startCol: 0, rows };
}

describe('beberapa tabel dalam satu tab', () => {
  it('mengenali tiga tabel beserta judulnya dan batas tiap tabel', () => {
    const g = threeTables(); const t = detectTaskTables(g);
    expect(t.map((x) => x.title)).toEqual(['ASSET 3D', 'ASSET UI', 'SCRIPT']);
    expect(t.map((x) => x.cols.headerRow)).toEqual([2, 11, 20]);
    expect(t[0].limit).toBe(9); expect(t[1].limit).toBe(18); expect(t[2].limit).toBeNull();   // limit = baris judul tabel berikutnya (indeks 0)
    expect(t[2].cols).toMatchObject({ name: 1, desc: 2, pic: 5, deadline: 6, status: 7, link: 8 });
  });
  it('tab satu tabel tetap satu tabel; detectTaskColumns = tabel pertama', () => {
    expect(detectTaskTables(assetGame())).toHaveLength(1);
    expect(detectTaskColumns(threeTables())!.headerRow).toBe(2);
  });
  it('tabel tanpa baris judul diberi nama dari kolom Nama-nya; sisa data (angka) di atas bukan judul', () => {
    const rows: Cell[][] = [[c('ASSET GAME')], HEADER.map((h) => c(h)), ...numbered(3), blankRow(), blankRow(), blankRow(),
      ['No', 'To do list', 'Desc', 'Definition Of Done', 'Kebutuhan Implementasi', 'Kategori', 'PIC', 'Deadline'].map((h) => c(h)), [c('1'), c('Fungsi mage')]];
    const t = detectTaskTables({ startRow: 0, startCol: 0, rows });
    expect(t.map((x) => x.title)).toEqual(['ASSET GAME', 'To do list']);
    expect(t[1].cols).toMatchObject({ name: 1, desc: 2, pic: 6, deadline: 7, status: null });
    expect(t[0].limit).toBe(8);
  });
  it('judul kembar diberi nomor', () => {
    const g: Grid = { startRow: 0, startCol: 0, rows: [[c('X')], HEADER.map((h) => c(h)), [], [c('X')], HEADER.map((h) => c(h))] };
    expect(detectTaskTables(g).map((x) => x.title)).toEqual(['X', 'X (2)']);
  });
  it('acuan tab: gabung / pisah; nama tab yang memuat pemisah tetap utuh', () => {
    expect(joinTabRef('Sheet1', 'SCRIPT')).toBe('Sheet1 › SCRIPT'); expect(joinTabRef('Sheet1')).toBe('Sheet1');
    expect(splitTabRef('Sheet1 › SCRIPT', ['Sheet1'])).toEqual({ tab: 'Sheet1', table: 'SCRIPT' });
    expect(splitTabRef('Sheet1', ['Sheet1'])).toEqual({ tab: 'Sheet1', table: null });
    expect(splitTabRef('A › B', ['A › B'])).toEqual({ tab: 'A › B', table: null });
  });
  it('resolveTable: pilih menurut nama (tanpa peduli huruf besar), tanpa nama = pertama, salah nama = null', () => {
    const g = threeTables();
    expect((resolveTable(g, 'script').table as any).title).toBe('SCRIPT');
    expect((resolveTable(g, null).table as any).title).toBe('ASSET 3D');
    expect(resolveTable(g, 'Hilang').table).toBeNull();
  });
  it('tiap tabel mengisi baris kosongnya sendiri, tidak masuk ke tabel lain', () => {
    const g = threeTables(5, [2, 0, 3]); const [a, u, sc] = detectTaskTables(g);
    expect(pickTargetRow(g, a.cols, a.limit)).toEqual({ row: 5, appended: false, no: null });      // baris ke-3 data ASSET 3D
    expect(pickTargetRow(g, u.cols, u.limit)).toEqual({ row: 12, appended: false, no: null });
    expect(pickTargetRow(g, sc.cols, sc.limit)).toEqual({ row: 24, appended: false, no: null });
  });
  it('tabel penuh: baris kosong pemisah dipakai dulu, lalu baris SISIPAN (tabel lain tidak tertimpa)', () => {
    const g = threeTables(5, [5, 0, 0]); const [a] = detectTaskTables(g);
    // 5 baris data penuh; 2 baris kosong pemisah (baris 8-9) -> baris 8 dipakai, baris 9 tetap jadi pemisah
    expect(pickTargetRow(g, a.cols, a.limit)).toEqual({ row: 8, appended: false, no: 6 });   // baris kosong tak bernomor: tulis No 6
    // isi baris 8 -> tinggal 1 pemisah: sisipkan
    g.rows[7][1] = c('Ekstra'); g.rows[7][5] = c('Azmi'); g.rows[7][0] = c('6');
    expect(pickTargetRow(g, a.cols, a.limit)).toEqual({ row: 9, appended: true, no: 7, insert: true });
  });
  it('tanpa baris pemisah: sisipan tepat sebelum judul tabel berikutnya', () => {
    const rows: Cell[][] = [[c('A')], HEADER.map((h) => c(h)), ...numbered(2, 2), [c('B')], HEADER.map((h) => c(h)), ...numbered(2)];
    const g: Grid = { startRow: 0, startCol: 0, rows }; const [a] = detectTaskTables(g);
    expect(pickTargetRow(g, a.cols, a.limit)).toEqual({ row: 5, appended: true, no: 3, insert: true });
  });
  it('dropdown & pencarian baris dibatasi pada tabelnya sendiri', () => {
    const g = threeTables(5, [1, 1, 0]); const [a, u] = detectTaskTables(g);
    expect(columnOptions(g, a.cols, 7, a.limit)).toEqual(OPTS); expect(columnOptions(g, u.cols, 7, u.limit)).toEqual(['Todo', 'Done']);
    expect(findTaskRow(g, u.cols, null, 'Isi 1', u.limit)).toBe(12);   // "Isi 1" ada di ASSET 3D (baris 3) dan ASSET UI (baris 12)
    expect(findTaskRow(g, a.cols, null, 'Isi 1', a.limit)).toBe(3);
    expect(findTaskRow(g, a.cols, 12, 'Isi 1', a.limit)).toBe(3);      // baris tersimpan di luar tabel diabaikan
  });
});

/* ───────────── Tabel Script (kolom khusus: DoD, Kebutuhan Implementasi, Kategori; tanpa Status) ───────────── */
import { cleanExtra, extraSpecs } from '../../src/lib/documents/task-sheet';
const SCRIPT_REAL = ['No', 'To do list', 'Desc', 'Definition Of Done', 'Kebutuhan Implementasi', 'Kategori', 'PIC', 'Deadline', 'Link Script'];
function scriptTable(catOpts?: string[]): Grid {
  const rows: Cell[][] = [[c('Script Game')], SCRIPT_REAL.map((h) => c(h))];
  for (let i = 1; i <= 4; i++) { const r = Array.from({ length: 9 }, () => c()); r[0] = c(String(i)); if (catOpts) r[5] = c('', catOpts); rows.push(r); }
  return { startRow: 0, startCol: 0, rows };
}
describe('tabel Script', () => {
  it('mengenali kolom khusus Script (urutan kolom bebas: Kategori sebelum PIC)', () => {
    const cols = detectTaskColumns(scriptTable())!;
    expect(cols).toMatchObject({ headerRow: 2, no: 0, name: 1, desc: 2, dod: 3, impl: 4, category: 5, pic: 6, deadline: 7, link: 8, status: null });
    expect(recognizedLabels(cols)).toEqual(['Nama', 'Deskripsi', 'Definition of Done', 'Kebutuhan implementasi', 'PIC', 'Deadline', 'Kategori', 'Link']);
  });
  it('tabel Asset tidak punya isian tambahan; Script punya tiga', () => {
    const a = assetGame(); expect(extraSpecs(a, detectTaskColumns(a)!)).toEqual([]);
    const s = scriptTable(['Gameplay', 'UI']);
    expect(extraSpecs(s, detectTaskColumns(s)!).map((x) => [x.key, x.multiline, x.options])).toEqual([['dod', true, null], ['impl', true, null], ['category', false, ['Gameplay', 'UI']]]);
  });
  const info = { title: 'Perbaikan Workspace', description: 'fix bug', status: 'in_progress', dueAt: null, pics: ['Azmi'], links: [] as string[] };
  it('menulis DoD, Kebutuhan Implementasi, dan Kategori ke kolomnya masing-masing', () => {
    const g = scriptTable(['Gameplay', 'UI']); const cols = detectTaskColumns(g)!;
    const v = buildFieldValues(cols, { ...info, extra: { dod: 'Build lolos', impl: 'Akses API', category: 'gameplay' } }, ['name', 'desc', 'dod', 'impl', 'pic', 'deadline', 'category', 'status', 'link'], { statusOptions: null, picOptions: null, categoryOptions: columnOptions(g, cols, cols.category) });
    expect(v).toMatchObject({ name: 'Perbaikan Workspace', dod: 'Build lolos', impl: 'Akses API', category: 'Gameplay', pic: 'Azmi' });
    expect(v.status).toBeUndefined();                                    // tabel Script tidak punya Status
    const w = toCellWrites('Sheet1', cols, 3, v, 1).map((x) => x.range);
    expect(w).toContain("'Sheet1'!D3"); expect(w).toContain("'Sheet1'!E3"); expect(w).toContain("'Sheet1'!F3");
  });
  it('isian kosong tidak menimpa sel; kategori di luar dropdown dilewati; tanpa dropdown = teks bebas', () => {
    const g = scriptTable(['Gameplay']); const cols = detectTaskColumns(g)!;
    expect(buildFieldValues(cols, info, ['dod', 'impl', 'category'], { statusOptions: null, picOptions: null, categoryOptions: ['Gameplay'] })).toEqual({});
    expect(buildFieldValues(cols, { ...info, extra: { category: 'Lain' } }, ['category'], { statusOptions: null, picOptions: null, categoryOptions: ['Gameplay'] })).toEqual({});
    expect(buildFieldValues(cols, { ...info, extra: { category: 'Lain' } }, ['category'], { statusOptions: null, picOptions: null, categoryOptions: null })).toEqual({ category: 'Lain' });
  });
  it('tabel Asset: isian tambahan dari form diabaikan (kolomnya tidak ada)', () => {
    const cols = detectTaskColumns(assetGame())!;
    expect(buildFieldValues(cols, { ...info, extra: { dod: 'x' } }, ['dod', 'impl', 'category'], { statusOptions: null, picOptions: null })).toEqual({});
  });
  it('cleanExtra: hanya kunci dikenal, dipangkas, kosong dibuang', () => {
    expect(cleanExtra({ dod: '  ok  ', impl: '', category: 5, evil: 'x' })).toEqual({ dod: 'ok' });
    expect(cleanExtra(null)).toEqual({}); expect(cleanExtra({ dod: 'a'.repeat(6000) }).dod).toHaveLength(5000);
  });
});
