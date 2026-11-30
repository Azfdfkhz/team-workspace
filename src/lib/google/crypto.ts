import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// Enkripsi AES-256-GCM untuk refresh token Google sebelum disimpan di database.
// Kunci (INTEGRATION_TOKEN_ENCRYPTION_KEY) hanya ada di server, tidak pernah masuk database.
// Format tersimpan: v1.<iv>.<authTag>.<ciphertext> (semua base64).
const VERSION = 'v1';

export function getEncryptionKey(env: Record<string, string | undefined> = process.env): Buffer {
  const hex = env.INTEGRATION_TOKEN_ENCRYPTION_KEY?.trim() ?? '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('INTEGRATION_TOKEN_ENCRYPTION_KEY harus berisi 64 karakter heksadesimal (32 byte).');
  }
  return Buffer.from(hex, 'hex');
}

export function encryptSecret(plain: string, key: Buffer = getEncryptionKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join('.');
}

export function decryptSecret(payload: string, key: Buffer = getEncryptionKey()): string {
  const [version, iv, tag, data] = payload.split('.');
  if (version !== VERSION || !iv || !tag || !data) throw new Error('Format token tersimpan tidak dikenali.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    throw new Error('Token Drive tidak bisa dibuka (kunci enkripsi berubah atau data rusak). Hubungkan ulang Drive.');
  }
}