import { describe, it, expect } from 'vitest';
import { parseGoogleLink } from '../../src/lib/documents/link';
import { formatDateId, parseDateId, looksLikeDate } from '../../src/lib/documents/dates-id';
import { detectDocType } from '../../src/lib/documents/detect-type';
import { buildDocModel } from '../../src/lib/documents/doc-model';
import { buildTableView, cellRef, colLetter, detectIO, detectIOTables, gridFromApi, headerTexts, statusTone } from '../../src/lib/documents/sheet-model';

describe('link Google', () => {
  it('mengenali Sheets dan Docs (termasuk /u/0/)', () => {
    expect(parseGoogleLink('https://docs.google.com/spreadsheets/d/1AbCdEf123/edit#gid=0')).toEqual({ kind: 'sheet', id: '1AbCdEf123' });
    expect(parseGoogleLink(' https://docs.google.com/document/u/0/d/1AbCdEf123_x-y/edit?usp=sharing ')).toEqual({ kind: 'doc', id: '1AbCdEf123_x-y' });
  });
  it('menolak yang bukan Docs/Sheets', () => {
    for (const u of ['', 'bukan url', 'http://docs.google.com/document/d/1AbCdEf123/edit', 'https://evil.com/document/d/1AbCdEf123/edit',
      'https://docs.google.com.evil.com/document/d/1AbCdEf123/edit', 'https://docs.google.com/presentation/d/1AbCdEf123/edit', 'https://drive.google.com/file/d/1AbCdEf123/view'])
      expect(parseGoogleLink(u)).toBeNull();
  });
});

describe('tanggal Indonesia', () => {
  it('mengurai berbagai format', () => {
    expect(parseDateId('10 Juni 2025')).toBe('2025-06-10');
    expect(parseDateId('28 mei 2025')).toBe('2025-05-28');
    expect(parseDateId('21 Agu 2025')).toBe('2025-08-21');
    expect(parseDateId('10/06/2025')).toBe('2025-06-10');
    expect(parseDateId('2025-06-10')).toBe('2025-06-10');
  });
  it('menolak tanggal yang tidak ada', () => {
    expect(parseDateId('31 Februari 2025')).toBeNull();
    expect(parseDateId('Done')).toBeNull();
    expect(parseDateId('')).toBeNull();
  });
  it('memformat dan mendeteksi mirip tanggal', () => {
    expect(formatDateId('2025-06-10')).toBe('10 Juni 2025');
    expect(looksLikeDate('22 Mei 2025')).toBe(true);
    expect(looksLikeDate('Progres')).toBe(false);
  });
});

describe('jenis dokumen', () => {
  it('menebak dari judul dan kolom', () => {
    expect(detectDocType('doc', 'Game Design Document — BeyondTheStars')).toBe('GDD');
    expect(detectDocType('doc', 'GDD — Sistem Pertarungan')).toBe('GDD');
    expect(detectDocType('sheet', 'Daftar', ['No', 'Nama Asset', 'PIC'])).toBe('Asset Game');
    expect(detectDocType('sheet', 'Asset Game — BeyondTheStars')).toBe('Asset Game');
    expect(detectDocType('sheet', 'Anggaran')).toBe('Sheet');
    expect(detectDocType('doc', 'Catatan')).toBe('Dokumen');
  });
});

describe('model Google Docs', () => {
  const para = (text: string, extra: any = {}) => ({ paragraph: { elements: [{ textRun: { content: text + '\n', textStyle: extra.style ?? {} } }], ...extra.p } });
  const doc = {
    lists: { L1: { listProperties: { nestingLevels: [{ glyphType: 'DECIMAL' }] } }, L2: { listProperties: { nestingLevels: [{ glyphSymbol: '●' }] } } },
    body: { content: [
      { sectionBreak: {} },
      para('BeyondTheStars', { p: { paragraphStyle: { namedStyleType: 'TITLE' } } }),
      para('Game Design Document · versi 1.2', { p: { paragraphStyle: { namedStyleType: 'SUBTITLE' } } }),
      para('1. Ringkasan', { p: { paragraphStyle: { namedStyleType: 'HEADING_1' } } }),
      para('Game <b>aksi</b> RPG', { style: { bold: true, link: { url: 'https://example.com' } } }),
      para('Slime', { p: { bullet: { listId: 'L1', nestingLevel: 0 } } }),
      para('Goblin', { p: { bullet: { listId: 'L1', nestingLevel: 0 } } }),
      para('Boss', { p: { bullet: { listId: 'L2', nestingLevel: 0 } } }),
      para('2. Karakter', { p: { paragraphStyle: { namedStyleType: 'HEADING_2' } } }),
      { table: { tableRows: [{ tableCells: [{ content: [para('Kelas')] }, { content: [para('Peran')] }] }, { tableCells: [{ content: [para('Mage')] }, { content: [para('Sihir')] }] }] } },
      para('javascript:alert(1)', { style: { link: { url: 'javascript:alert(1)' } } }),
    ] },
  };
  const m = buildDocModel(doc);
  it('membuat blok dan daftar isi', () => {
    expect(m.blocks.map((b) => b.t)).toEqual(['title', 'subtitle', 'heading', 'p', 'list', 'list', 'heading', 'table', 'p']);
    expect(m.toc).toEqual([{ id: 'h-1', text: '1. Ringkasan', level: 1 }, { id: 'h-2', text: '2. Karakter', level: 2 }]);
  });
  it('daftar bernomor vs butir', () => {
    const lists = m.blocks.filter((b) => b.t === 'list') as any[];
    expect(lists[0].items.map((i: any) => i.label)).toEqual(['1.', '2.']);
    expect(lists[1].items.map((i: any) => i.label)).toEqual(['•']);
  });
  it('tabel dan tautan aman', () => {
    const t = m.blocks.find((b) => b.t === 'table') as any;
    expect(t.rows[1][0][0][0].text).toBe('Mage');
    expect((m.blocks[3] as any).runs[0].href).toBe('https://example.com');
    expect((m.blocks[8] as any).runs[0].href).toBeUndefined();   // javascript: dibuang
  });
});

/* Sheet "Asset Game": judul di baris 6, header di baris 8, data baris 9..59 (51 aset), dropdown sampai baris 60. */
function assetSheet() {
  const cell = (v: string, extra: any = {}) => ({ formattedValue: v, ...extra });
  const statusDV = { dataValidation: { condition: { type: 'ONE_OF_LIST', values: [{ userEnteredValue: 'Not Started' }, { userEnteredValue: 'Progres' }, { userEnteredValue: 'Done' }] } } };
  const picDV = { dataValidation: { condition: { type: 'ONE_OF_LIST', values: ['Bagas', 'Pelangi', 'Abraham', 'Azmi'].map((x) => ({ userEnteredValue: x })) } } };
  const empty = { values: [] };
  const rowData: any[] = [empty, empty, empty, empty, empty, { values: [cell('ASSET GAME')] }, empty,
    { values: ['No', 'Nama Asset', 'Deskripsi Asset', 'Jumlah', 'Gambar Referensi', 'PIC', 'Deadline', 'Status', 'Link Asset'].map((x) => cell(x)) }];
  const statuses = [...Array(39).fill('Done'), 'Progres', 'Progres', 'Not Started', ...Array(6).fill(''), '10 Juni 2025', '28 Mei 2025', '22 Mei 2025'];
  statuses.forEach((st, i) => rowData.push({ values: [cell(String(i + 1)), cell(`Asset ${i + 1}`), cell(''), cell(''), cell(''),
    cell(i % 2 ? 'Bagas' : '', picDV), cell(i === 1 ? '10 Juni 2025' : ''), cell(st, statusDV), cell(i === 1 ? 'drive.google.com/x' : '', i === 1 ? { hyperlink: 'https://drive.google.com/x' } : {})] }));
  rowData.push({ values: [cell(''), cell(''), cell(''), cell(''), cell(''), cell('', picDV), cell(''), cell('', statusDV)] });  // baris 60: hanya dropdown
  return { data: [{ startRow: 0, startColumn: 0, rowData }] };
}

describe('tampilan tabel', () => {
  const v = buildTableView(gridFromApi(assetSheet()));
  it('huruf kolom dan nomor baris asli', () => {
    expect(v.cols.map((c) => c.letter).join('')).toBe('ABCDEFGHI');
    expect(v.rows[0]).toMatchObject({ row: 6, kind: 'title' });
    expect(v.rows[1]).toMatchObject({ row: 8, kind: 'header' });
    expect(v.rows[2].row).toBe(9);
    expect(v.dataCount).toBe(51);
    expect(headerTexts(v)[1]).toBe('Nama Asset');
  });
  it('menyimpan hyperlink', () => expect(v.rows[3].cells[8].link).toBe('https://drive.google.com/x'));
  it('colLetter', () => { expect(colLetter(0)).toBe('A'); expect(colLetter(25)).toBe('Z'); expect(colLetter(26)).toBe('AA'); });
});

describe('Input & Output', () => {
  const io = detectIO(gridFromApi(assetSheet()))!;
  it('mengenali kolom dan rentang sel', () => {
    expect(io.headerRow).toBe(8); expect(io.nameLabel).toBe("Nama Asset");
    expect(io.cols).toMatchObject({ no: 0, name: 1, pic: 5, deadline: 6, status: 7 });
    expect(io.ranges).toEqual({ pic: 'F9:F60', deadline: 'G9:G60', status: 'H9:H60', category: null });
    expect(io.rows.length).toBe(51);
    expect(io.rows[0]).toMatchObject({ row: 9, name: 'Asset 1' });
  });
  it('opsi dari dropdown', () => {
    expect(io.statusOptions).toEqual(['Not Started', 'Progres', 'Done']);
    expect(io.picOptions).toEqual(['Abraham', 'Azmi', 'Bagas', 'Pelangi']);
    expect(io.statusFromDropdown).toBe(true);
  });
  it('ringkasan dihitung oleh website', () => {
    expect(io.summary.total).toBe(51);
    expect(io.summary.percent).toBe(76);
    expect(io.summary.counts.map((c) => [c.label, c.count])).toEqual([['Done', 39], ['Progres', 2], ['Not Started', 1], ['Belum diisi', 9]]);
    expect(io.summary.invalidStatus).toBe(3);
  });
  it('null bila bukan tabel PIC/Deadline/Status', () => {
    expect(detectIO(gridFromApi({ data: [{ rowData: [{ values: [{ formattedValue: 'a' }, { formattedValue: 'b' }] }] }] }))).toBeNull();
  });
  it('tanpa dropdown: opsi dari isi kolom, tanggal bukan status', () => {
    const g = gridFromApi({ data: [{ rowData: [
      { values: ['Nama', 'PIC', 'Deadline', 'Status'].map((x) => ({ formattedValue: x })) },
      { values: ['A', 'Rina', '', 'Done'].map((x) => ({ formattedValue: x })) },
      { values: ['B', 'Dimas', '', '3 Mei 2025'].map((x) => ({ formattedValue: x })) },
    ] }] });
    const m = detectIO(g)!;
    expect(m.statusOptions).toEqual(['Done']); expect(m.summary.invalidStatus).toBe(1); expect(m.summary.percent).toBe(50);
  });
  it('nada status & alamat sel', () => {
    expect(statusTone('Done')).toBe('ok'); expect(statusTone('Progres')).toBe('progress'); expect(statusTone('Not Started')).toBe('todo'); expect(statusTone('Review')).toBe('other');
    expect(cellRef("Bagas' Sheet", 5, 10)).toBe("'Bagas'' Sheet'!F10");
  });
});

/* ───────────── Input & Output: beberapa tabel dalam satu tab ───────────── */
describe('Input & Output dengan beberapa tabel', () => {
  const cell = (v = '') => ({ v });
  const row = (...v: string[]) => Array.from({ length: 9 }, (_, i) => cell(v[i] ?? ''));
  const A = ['No', 'Nama Asset', 'Deskripsi Asset', 'Jumlah', 'Gambar Referensi Asset', 'PIC', 'Deadline', 'Status', 'Link Asset'];
  const S = ['No', 'To do list', 'Desc', 'Definition Of Done', 'Kebutuhan Implementasi', 'Kategori', 'PIC', 'Deadline', 'Link Script'];   // tanpa Status
  const grid = {
    startRow: 0, startCol: 0, rows: [
      row('ASSET GAME'), row(), row(...A), row('1', 'Tong kecil', '', '', '', 'azmi', '25 Desember 2026', 'Progres'), row('2'), row('3'), row(), row(),
      row('Asset UI'), row(), row(...A), row('1', 'Tombol', '', '', '', 'budi', '1 Januari 2027', 'Done'), row('2'), row(), row(), row(), row(),
      row('Script Game'), row(), row(...S), row('1', 'Fungsi mage', '', '', '', '', 'raihan', '18 Mei 2026'), row('2'),
    ],
  };
  it('tiap tabel punya barisnya sendiri; judul kolom tabel lain tidak ikut menjadi baris data', () => {
    const t = detectIOTables(grid);
    expect(t.map((x) => x.title)).toEqual(['ASSET GAME', 'Asset UI', 'Script Game']);          // Script tanpa Status ikut terbaca (memakai Kategori)
    expect(t[2].hasStatus).toBe(false); expect(t[2].rows.map((r) => r.name)).toEqual(['Fungsi mage']); expect(t[2].rows[0].pic).toBe('raihan');
    expect(t[0].rows.map((r) => r.name)).toEqual(['Tong kecil']);
    expect(t[1].rows.map((r) => r.name)).toEqual(['Tombol']);
    expect(t[0].ranges.status).toBe('H4:H4'); expect(t[1].ranges.status).toBe('H12:H12');   // berhenti di data terakhir tabel itu sendiri
    expect(t[0].summary.total).toBe(1);
  });
  it('detectIO(grid, n, nama) memilih tabel menurut nama; nama salah = null', () => {
    expect(detectIO(grid as any, 1000, 'asset ui')!.rows[0].name).toBe('Tombol');
    expect(detectIO(grid as any, 1000, 'Hilang')).toBeNull();
    expect(detectIO(grid as any)!.title).toBe('ASSET GAME');
  });
  it('tampilan Tabel menandai judul kolom & judul tabel berikutnya (bukan sebagai data)', () => {
    const v = buildTableView(grid as any);
    expect(v.rows.filter((r) => r.kind === 'header').map((r) => r.row)).toEqual([3, 11, 20]);
    expect(v.rows.filter((r) => r.kind === 'title').map((r) => r.row)).toEqual([1, 9, 18]);
    expect(v.dataCount).toBe(7);
  });
});

/* ───────────── Tabel Script di Input & Output + tab Google Docs ───────────── */
import { buildDocTabs } from '../../src/lib/documents/doc-model';
import { summarizeNoStatus } from '../../src/lib/documents/sheet-model';
const cc = (v = '', opts?: string[]) => ({ v, opts });
describe('Input & Output: tabel Script (tanpa Status)', () => {
  const H = ['No', 'To do list', 'Desc', 'Definition Of Done', 'Kebutuhan Implementasi', 'Kategori', 'PIC', 'Deadline', 'Link Script'];
  const A = ['No', 'Nama Asset', 'Deskripsi Asset', 'Jumlah', 'Gambar Referensi Asset', 'PIC', 'Deadline', 'Status', 'Link Asset'];
  const blank = () => Array.from({ length: 9 }, () => cc());
  const grid = { startRow: 0, startCol: 0, rows: [
    [cc('Asset Game')], A.map((h) => cc(h)),
    (() => { const r = blank(); r[0] = cc('1'); r[1] = cc('Tong'); r[5] = cc('Azmi'); r[6] = cc('25 Desember 2026'); r[7] = cc('Done', ['Progres', 'Done']); return r; })(),
    blank(), blank(),
    [cc('Script Game')], H.map((h) => cc(h)),
    (() => { const r = blank(); r[0] = cc('1'); r[1] = cc('Perbaikan Workspace'); r[2] = cc('fix bug'); r[3] = cc('Build lolos'); r[5] = cc('Gameplay', ['Gameplay', 'UI']); r[6] = cc('Azmi'); r[7] = cc('8 Desember 2026'); r[8] = cc('https://drive.google.com/file/d/1/view'); return r; })(),
    (() => { const r = blank(); r[0] = cc('2'); r[1] = cc('wewe'); r[6] = cc('Azmi'); return r; })(),
    (() => { const r = blank(); r[0] = cc('3'); return r; })(),
  ] };
  const t = detectIOTables(grid);
  it('Script ikut terbaca bersama tabel Asset, masing-masing dengan batasnya', () => {
    expect(t.map((x) => [x.title, x.hasStatus, x.rows.length])).toEqual([['Asset Game', true, 1], ['Script Game', false, 2]]);
  });
  it('kolom Script dikenali per tabel (Kategori F, PIC G, Deadline H) dan rentang sel benar', () => {
    const s = t[1];
    expect(s.cols).toMatchObject({ name: 1, category: 5, pic: 6, deadline: 7, status: null });
    expect(s.ranges.status).toBeNull(); expect(s.ranges.category).toBe('F8:F9'); expect(s.categoryOptions).toEqual(['Gameplay', 'UI']);
  });
  it('baris Script membawa keterangan (Desc, DoD, Link) tanpa menganggapnya sebagai sel yang bisa diubah', () => {
    expect(t[1].rows[0]).toMatchObject({ name: 'Perbaikan Workspace', pic: 'Azmi', category: 'Gameplay', status: '' });
    expect(t[1].rows[0].details.map((d) => d.label)).toEqual(['Deskripsi', 'Definition of Done', 'Link']);
    expect(t[1].rows[1].details).toEqual([]);
  });
  it('ringkasan tanpa Status: baris terisi lengkap + hitungan per kategori', () => {
    expect(t[1].summary).toMatchObject({ total: 2, done: 1, percent: 50 });
    expect(t[1].summary.counts).toEqual([{ label: 'Gameplay', count: 1, tone: 'other' }, { label: 'UI', count: 0, tone: 'other' }, { label: 'Belum ada kategori', count: 1, tone: 'unset' }]);
    expect(summarizeNoStatus([], [])).toMatchObject({ total: 0, percent: 0 });
  });
  it('tabel Asset tetap memakai Status', () => { expect(t[0].summary).toMatchObject({ total: 1, done: 1, percent: 100 }); expect(t[0].cols.category).toBeNull(); });
});

describe('tab Google Docs', () => {
  const body = (text: string) => ({ body: { content: [{ paragraph: { elements: [{ textRun: { content: `${text}\n` } }], paragraphStyle: { namedStyleType: 'HEADING_1' } } }, { paragraph: { elements: [{ textRun: { content: `isi ${text}\n` } }] } }] } });
  it('membaca semua tab dan sub-tab sesuai urutan, masing-masing dengan isinya sendiri', () => {
    const tabs = buildDocTabs({ title: 'PRD', tabs: [
      { tabProperties: { tabId: 't.0', title: 'Ringkasan' }, documentTab: body('A'), childTabs: [{ tabProperties: { tabId: 't.1', title: 'Detail' }, documentTab: body('B') }] },
      { tabProperties: { tabId: 't.2', title: 'Lampiran' }, documentTab: body('C') },
    ] });
    expect(tabs.map((x) => [x.id, x.title, x.depth])).toEqual([['t.0', 'Ringkasan', 0], ['t.1', 'Detail', 1], ['t.2', 'Lampiran', 0]]);
    expect(tabs[1].model.toc.map((x) => x.text)).toEqual(['B']);
    expect((tabs[2].model.blocks[1] as any).runs[0].text).toBe('isi C');
  });
  it('dokumen tanpa daftar tab = satu tab', () => {
    const tabs = buildDocTabs({ title: 'Lama', ...body('X') });
    expect(tabs).toHaveLength(1); expect(tabs[0]).toMatchObject({ id: 'main', title: 'Lama' }); expect(tabs[0].model.toc).toHaveLength(1);
  });
});
