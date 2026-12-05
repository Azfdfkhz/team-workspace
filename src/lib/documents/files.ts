// Jenis file untuk filter di halaman Dokumen (Gambar / Dokumen / Link) dan warna folder.
export type FileType = 'image' | 'doc' | 'link';
export const TYPE_CHIPS: { key: 'all' | FileType; label: string }[] = [
  { key: 'all', label: 'Semua' }, { key: 'image', label: 'Gambar' }, { key: 'doc', label: 'Dokumen' }, { key: 'link', label: 'Link' },
];
export function fileType(sourceType: string, mime?: string | null): FileType {
  if (sourceType === 'external_link') return 'link';
  if (mime?.startsWith('image/')) return 'image';
  return 'doc';
}
export const parseTypeFilter = (v?: string): 'all' | FileType => (v === 'image' || v === 'doc' || v === 'link' ? v : 'all');

/** Warna ikon folder (token di globals.css, ikut mode gelap). */
export const TONE_CLS: Record<string, string> = {
  green: 'bg-primary-light text-primary', orange: 'bg-warn-soft text-warn', blue: 'bg-blue-soft text-blue',
  purple: 'bg-purple-soft text-purple', gray: 'bg-neutral-soft text-muted',
};
export const TONE_LABEL: Record<string, string> = { green: 'Hijau', orange: 'Oranye', blue: 'Biru', purple: 'Ungu', gray: 'Abu-abu' };
export const fileCount = (n: number) => (n ? `${n} file` : 'Kosong');
