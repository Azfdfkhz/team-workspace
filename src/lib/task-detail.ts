/** Fungsi murni untuk halaman Detail tugas (mudah dites). */
export const STEPS = ['To do', 'Dikerjakan', 'Direview', 'Selesai'] as const;

/** Posisi tahap pada penunjuk progres. Revisi kembali ke "Dikerjakan". -1 = dibatalkan (tidak ada tahap aktif). */
export function stepIndex(status: string): number {
  switch (status) {
    case 'not_started': case 'todo': return 0;
    case 'in_progress': case 'revision': return 1;
    case 'in_review': return 2;
    case 'completed': return 3;
    default: return -1;
  }
}

/** "2,6 MB" (koma desimal Indonesia). */
export function ukuranFile(n?: number | string | null): string {
  const b = Number(n); if (!Number.isFinite(b) || b <= 0) return '';
  if (b < 1024 ** 2) return `${Math.max(1, Math.round(b / 1024))} KB`;
  const v = b < 1024 ** 3 ? b / 1024 ** 2 : b / 1024 ** 3;
  return `${v.toFixed(1).replace('.', ',')} ${b < 1024 ** 3 ? 'MB' : 'GB'}`;
}

/** Singkatan jenis file untuk lencana kecil (PDF, PNG, DOCX, LINK, …). */
export function jenisFile(v: { file_name?: string | null; mime_type?: string | null; external_url?: string | null }): string {
  if (v.external_url) return 'LINK';
  const ext = (v.file_name ?? '').split('.').pop()?.toLowerCase() ?? '';
  if (ext && ext.length <= 5 && ext !== (v.file_name ?? '').toLowerCase()) return ext.toUpperCase();
  const m = v.mime_type ?? '';
  if (m === 'application/pdf') return 'PDF';
  if (m.startsWith('image/')) return 'IMG';
  return 'FILE';
}

export const SUMBER_FILE = (v: { provider_file_id?: string | null; storage_path?: string | null }) =>
  v.provider_file_id ? 'Google Drive' : v.storage_path ? 'Penyimpanan tim' : '';
