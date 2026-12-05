// Menyiapkan akses Drive untuk satu permintaan: baca token terenkripsi dari database,
// buka (dekripsi), lalu tukar jadi access token jangka pendek.
import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptSecret, getEncryptionKey } from './crypto';
import { getConfig, refreshAccessToken } from './oauth';

export type DriveAccess = { accessToken: string; rootFolderId: string; accountEmail: string | null };

/** Mengembalikan null bila Drive belum dihubungkan. Melempar Error (pesan ramah) bila koneksi bermasalah. */
export async function getDriveAccess(sb: SupabaseClient): Promise<DriveAccess | null> {
  const { data, error } = await sb.rpc('get_drive_connection');
  if (error) throw new Error(`Gagal membaca koneksi Drive: ${error.message}`);
  const row = (data as { encrypted_refresh_token: string; root_folder_id: string | null; account_email: string | null }[] | null)?.[0];
  if (!row) return null;
  if (!row.root_folder_id) throw new Error('Folder Drive belum siap. Minta Leader menghubungkan ulang Drive di Settings.');
  try {
    const refreshToken = decryptSecret(row.encrypted_refresh_token, getEncryptionKey());
    const accessToken = await refreshAccessToken(getConfig(), refreshToken);
    return { accessToken, rootFolderId: row.root_folder_id, accountEmail: row.account_email };
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    // izin sudah dicabut / kedaluwarsa (mode Testing: ±7 hari)
    if (/invalid_grant|expired|revoked|Hubungkan ulang/i.test(m)) throw new Error('Koneksi Google Drive sudah kedaluwarsa. Minta Leader menghubungkan ulang di Settings.');
    throw new Error(`Tidak bisa mengakses Google Drive: ${m}`);
  }
}