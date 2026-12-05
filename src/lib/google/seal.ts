// "Segel": membungkus data kecil menjadi teks acak terenkripsi yang hanya bisa dibuka SERVER.
// Dipakai agar browser boleh memegang "tiket" (alamat sesi upload, bukti upload)
// tanpa bisa membaca atau memalsukan isinya.
import { decryptSecret, encryptSecret, getEncryptionKey } from './crypto';

export type SealPurpose = 'session' | 'receipt';
export type SealData = Record<string, string | number>;

/** ttlSec = umur tiket dalam detik. */
export function seal(purpose: SealPurpose, data: SealData, ttlSec: number, now = Date.now()): string {
  return encryptSecret(JSON.stringify({ ...data, p: purpose, x: Math.floor(now / 1000) + ttlSec }), getEncryptionKey());
}

/** Membuka tiket. Mengembalikan null bila rusak, dipalsukan, salah jenis, atau sudah kedaluwarsa. */
export function unseal(token: string, purpose: SealPurpose, now = Date.now()): SealData | null {
  try {
    const d = JSON.parse(decryptSecret(token, getEncryptionKey())) as SealData;
    if (d.p !== purpose) return null;
    if (typeof d.x !== 'number' || d.x < Math.floor(now / 1000)) return null;
    return d;
  } catch {
    return null;
  }
}