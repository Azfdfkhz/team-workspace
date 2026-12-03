// "Jenis" dokumen ditebak dari judul dan (untuk Sheets) judul kolomnya. Pengguna tidak perlu mengisinya.
import type { GoogleKind } from './link';

export function detectDocType(kind: GoogleKind, title: string, headers: string[] = []): string {
  const h = headers.map((x) => x.trim().toLowerCase());
  if (h.includes('nama asset') || h.includes('nama aset') || /\basset\b|\baset\b/i.test(title)) return 'Asset Game';
  if (/\bgdd\b|game design/i.test(title)) return 'GDD';
  if (/\bprd\b|product requirement/i.test(title)) return 'PRD';
  if (/\bnotulen|\bmeeting notes?\b/i.test(title)) return 'Notulen';
  return kind === 'sheet' ? 'Sheet' : 'Dokumen';
}
