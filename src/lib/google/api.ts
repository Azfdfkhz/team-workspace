// Google Docs / Sheets / Drive (REST via fetch, tanpa dependency tambahan) untuk halaman Dokumen.
// Semua fungsi menerima access token jangka pendek (lihat connection.ts) dan melempar GoogleApiError
// dengan `code` yang bisa diterjemahkan menjadi pesan ramah lewat friendlyGoogleError().
import type { GoogleKind } from '../documents/link';

const DRIVE = 'https://www.googleapis.com/drive/v3';
const DOCS = 'https://docs.googleapis.com/v1';
const SHEETS = 'https://sheets.googleapis.com/v4';
export const MIME_DOC = 'application/vnd.google-apps.document';
export const MIME_SHEET = 'application/vnd.google-apps.spreadsheet';
const FOLDER = 'application/vnd.google-apps.folder';

export type GoogleErrorCode = 'not_found' | 'forbidden' | 'scope' | 'api_disabled' | 'rate' | 'other';
export class GoogleApiError extends Error {
  constructor(message: string, public code: GoogleErrorCode, public status: number) { super(message); }
}

export async function toApiError(res: Response): Promise<GoogleApiError> {
  let msg = `HTTP ${res.status}`; let reasons: string[] = [];
  try {
    const j = await res.json();
    msg = j?.error?.message ?? j?.error_description ?? (typeof j?.error === 'string' ? j.error : msg);
    reasons = (j?.error?.details ?? []).map((d: any) => String(d?.reason ?? '')).filter(Boolean);
  } catch { /* bukan JSON */ }
  let code: GoogleErrorCode = 'other';
  if (reasons.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') || /insufficient (authentication )?scopes?/i.test(msg)) code = 'scope';
  else if (reasons.includes('SERVICE_DISABLED') || /has not been used in project|is disabled|API has not been enabled/i.test(msg)) code = 'api_disabled';
  else if (res.status === 404) code = 'not_found';
  else if (res.status === 403) code = 'forbidden';
  else if (res.status === 429) code = 'rate';
  return new GoogleApiError(`Google menolak permintaan: ${msg}`, code, res.status);
}

/** Pesan untuk pengguna (bukan pesan teknis Google). */
export function friendlyGoogleError(e: unknown, accountEmail?: string | null): string {
  if (!(e instanceof GoogleApiError)) return e instanceof Error ? e.message : 'Terjadi kesalahan saat menghubungi Google.';
  const acc = accountEmail || 'akun Drive yang terhubung';
  switch (e.code) {
    case 'not_found':
    case 'forbidden': return `Dokumen tidak ditemukan atau belum dibagikan ke ${acc}. Bagikan dokumennya ke akun itu (minimal sebagai Viewer; untuk Input & Output sebagai Editor).`;
    case 'scope': return 'Izin Google belum lengkap untuk membaca dokumen. Minta Leader menghubungkan ulang Google Drive di Settings.';
    case 'api_disabled': return 'Google Docs API / Google Sheets API belum diaktifkan di Google Cloud project. Aktifkan keduanya di APIs & Services, lalu coba lagi.';
    case 'rate': return 'Google membatasi permintaan untuk sementara. Coba lagi sebentar lagi.';
    default: return e.message;
  }
}

const H = (t: string) => ({ Authorization: `Bearer ${t}` });
async function getJson<T = any>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: H(token), cache: 'no-store' });
  if (!res.ok) throw await toApiError(res);
  return res.json();
}
const safeId = (id: string) => { if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new GoogleApiError('ID dokumen tidak valid.', 'not_found', 404); return id; };
const kindOf = (mime: string | undefined): GoogleKind | null => (mime === MIME_DOC ? 'doc' : mime === MIME_SHEET ? 'sheet' : null);

export type DriveMeta = { id: string; name: string; kind: GoogleKind | null; modifiedTime: string | null; modifiedBy: string | null; webViewLink: string | null; trashed: boolean };
const toMeta = (f: any): DriveMeta => ({
  id: String(f.id), name: String(f.name ?? ''), kind: kindOf(f.mimeType), modifiedTime: f.modifiedTime ?? null,
  modifiedBy: f.lastModifyingUser?.displayName ?? null, webViewLink: f.webViewLink ?? null, trashed: !!f.trashed,
});
const META_FIELDS = 'id,name,mimeType,modifiedTime,trashed,webViewLink,lastModifyingUser(displayName)';

export async function getDriveMeta(token: string, id: string): Promise<DriveMeta> {
  return toMeta(await getJson(`${DRIVE}/files/${safeId(id)}?${new URLSearchParams({ fields: META_FIELDS, supportsAllDrives: 'true' })}`, token));
}

/** Dokumen & Sheets di folder akar aplikasi dan satu tingkat subfolder (folder project). Terbaru dulu. */
export async function listDriveDocuments(token: string, rootFolderId: string): Promise<DriveMeta[]> {
  const root = safeId(rootFolderId);
  const sub = await getJson<{ files?: { id: string }[] }>(`${DRIVE}/files?${new URLSearchParams({
    q: `'${root}' in parents and mimeType='${FOLDER}' and trashed=false`, fields: 'files(id)', pageSize: '50', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' })}`, token);
  const parents = [root, ...(sub.files ?? []).map((f) => safeId(f.id))].slice(0, 40);
  const q = `(${parents.map((p) => `'${p}' in parents`).join(' or ')}) and (mimeType='${MIME_DOC}' or mimeType='${MIME_SHEET}') and trashed=false`;
  const r = await getJson<{ files?: any[] }>(`${DRIVE}/files?${new URLSearchParams({
    q, fields: `files(${META_FIELDS})`, orderBy: 'modifiedTime desc', pageSize: '200', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' })}`, token);
  return (r.files ?? []).map(toMeta);
}

// includeTabsContent: Google Docs punya beberapa tab; tanpa ini API hanya mengirim isi tab pertama.
export const getDocument = (token: string, id: string) => getJson(`${DOCS}/documents/${safeId(id)}?${new URLSearchParams({ includeTabsContent: 'true' })}`, token);

export type SheetTab = { sheetId: number; title: string };
export async function getSheetTabs(token: string, id: string): Promise<{ title: string; tabs: SheetTab[] }> {
  const j = await getJson(`${SHEETS}/spreadsheets/${safeId(id)}?${new URLSearchParams({ fields: 'properties.title,sheets.properties(sheetId,title,hidden)' })}`, token);
  const tabs: SheetTab[] = (j.sheets ?? []).map((s: any) => s.properties).filter((p: any) => p && !p.hidden).map((p: any) => ({ sheetId: Number(p.sheetId), title: String(p.title) }));
  return { title: String(j.properties?.title ?? ''), tabs };
}

export const quoteSheet = (title: string) => `'${title.replace(/'/g, "''")}'`;
export const GRID_MAX_ROWS = 500;
export const GRID_MAX_COLS = 26;   // A..Z

/** Satu tab: nilai tampilan (formattedValue), hyperlink, dan dropdown (data validation) tiap sel. */
export async function getSheetGrid(token: string, id: string, tabTitle: string): Promise<any> {
  const j = await getJson(`${SHEETS}/spreadsheets/${safeId(id)}?${new URLSearchParams({
    ranges: `${quoteSheet(tabTitle)}!A1:Z${GRID_MAX_ROWS}`, includeGridData: 'true',
    fields: 'sheets(properties.title,data(startRow,startColumn,rowData(values(formattedValue,hyperlink,dataValidation(condition(type,values(userEnteredValue)))))))',
  })}`, token);
  return j.sheets?.[0] ?? {};
}

/** Tulis teks apa adanya (RAW: tidak ditafsirkan sebagai rumus/tanggal oleh Sheets). */
export async function writeCellValues(token: string, id: string, cells: { range: string; value: string }[]): Promise<void> {
  if (!cells.length) return;
  const res = await fetch(`${SHEETS}/spreadsheets/${safeId(id)}/values:batchUpdate`, {
    method: 'POST', cache: 'no-store', headers: { ...H(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'RAW', data: cells.map((c) => ({ range: c.range, majorDimension: 'ROWS', values: [[c.value]] })) }),
  });
  if (!res.ok) throw await toApiError(res);
}

/* ───────────── Tugas → baris sheet ───────────── */
export type SheetTabInfo = SheetTab & { rowCount: number; colCount: number };
/** Seperti getSheetTabs, tetapi dengan ukuran grid (perlu untuk menambah baris di bawah data terakhir). */
export async function getSheetTabsInfo(token: string, id: string): Promise<SheetTabInfo[]> {
  const j = await getJson(`${SHEETS}/spreadsheets/${safeId(id)}?${new URLSearchParams({ fields: 'sheets.properties(sheetId,title,hidden,gridProperties(rowCount,columnCount))' })}`, token);
  return (j.sheets ?? []).map((s: any) => s.properties).filter((p: any) => p && !p.hidden).map((p: any) => ({
    sheetId: Number(p.sheetId), title: String(p.title), rowCount: Number(p.gridProperties?.rowCount ?? 1000), colCount: Number(p.gridProperties?.columnCount ?? 26) }));
}

/** Tulis sel (teks atau angka) apa adanya. Beda dengan writeCellValues: angka tetap angka (mis. kolom "No"). */
export async function writeCells(token: string, id: string, cells: { range: string; value: string | number }[]): Promise<void> {
  if (!cells.length) return;
  const res = await fetch(`${SHEETS}/spreadsheets/${safeId(id)}/values:batchUpdate`, {
    method: 'POST', cache: 'no-store', headers: { ...H(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'RAW', data: cells.map((c) => ({ range: c.range, majorDimension: 'ROWS', values: [[c.value]] })) }),
  });
  if (!res.ok) throw await toApiError(res);
}

/**
 * Menyiapkan baris BARU di bawah data terakhir: menambah baris grid bila sudah habis (atau, dengan `insert`, menyisipkan satu baris di antara dua tabel), lalu menyalin tampilan
 * (border, rata tengah, warna) dan dropdown dari baris data di atasnya. Hanya merapikan tampilan: kegagalan di sini tidak boleh
 * membatalkan penyimpanan tugas, jadi pemanggil menangkap galatnya.
 */
export async function prepareNewRow(token: string, id: string, tab: SheetTabInfo, row: number, copyFromRow: number | null, insert = false): Promise<void> {
  const send = async (requests: any[]) => {
    const res = await fetch(`${SHEETS}/spreadsheets/${safeId(id)}:batchUpdate`, {
      method: 'POST', cache: 'no-store', headers: { ...H(token), 'Content-Type': 'application/json' }, body: JSON.stringify({ requests }),
    });
    if (!res.ok) throw await toApiError(res);
  };
  // Menambah baris grid wajib berhasil (tanpa itu penulisan sel ditolak Google); menyalin tampilan hanya pemanis.
  // Tab dengan beberapa tabel: tabel ini penuh, jadi SISIPKAN satu baris di bawahnya (tabel di bawahnya bergeser turun, tidak tertimpa).
  if (insert) await send([{ insertDimension: { range: { sheetId: tab.sheetId, dimension: 'ROWS', startIndex: row - 1, endIndex: row }, inheritFromBefore: true } }]);
  else if (row > tab.rowCount) await send([{ appendDimension: { sheetId: tab.sheetId, dimension: 'ROWS', length: row - tab.rowCount } }]);
  if (copyFromRow && copyFromRow < row) {
    const rng = (r: number) => ({ sheetId: tab.sheetId, startRowIndex: r - 1, endRowIndex: r, startColumnIndex: 0, endColumnIndex: Math.min(tab.colCount, GRID_MAX_COLS) });
    try { await send(['PASTE_FORMAT', 'PASTE_DATA_VALIDATION'].map((pasteType) => ({ copyPaste: { source: rng(copyFromRow), destination: rng(row), pasteType } }))); } catch { /* tampilan saja */ }
  }
}
