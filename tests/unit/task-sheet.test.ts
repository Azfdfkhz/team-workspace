import { describe, it, expect } from 'vitest';
import type { Cell, Grid } from '../../src/lib/documents/sheet-model';
import { buildFieldValues, columnOptions, detectTaskColumns, findTaskRow, pickTargetRow, recognizedLabels, sheetStatusValue, submissionLinks, toCellWrites } from '../../src/lib/documents/task-sheet';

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
