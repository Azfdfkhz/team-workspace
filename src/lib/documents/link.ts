// Mengenali link Google Docs / Google Sheets yang ditempel pengguna.
export type GoogleKind = 'doc' | 'sheet';
export type ParsedLink = { kind: GoogleKind; id: string };

const RE = /^\/(?:u\/\d+\/)?(document|spreadsheets)\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{6,120})(?:[/?#]|$)/;

/** Mengembalikan jenis + ID dokumen, atau null bila bukan link Docs/Sheets (mis. link Drive biasa, Slides, atau situs lain). */
export function parseGoogleLink(input: string): ParsedLink | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== 'docs.google.com') return null;
  const m = RE.exec(u.pathname);
  if (!m) return null;
  return { kind: m[1] === 'document' ? 'doc' : 'sheet', id: m[2] };
}

export const googleUrl = (kind: GoogleKind, id: string) =>
  `https://docs.google.com/${kind === 'doc' ? 'document' : 'spreadsheets'}/d/${encodeURIComponent(id)}/edit`;

export const KIND_LABEL: Record<GoogleKind, string> = { doc: 'Google Docs', sheet: 'Google Sheets' };
export const KIND_BADGE: Record<GoogleKind, string> = { doc: 'DOC', sheet: 'XLS' };
