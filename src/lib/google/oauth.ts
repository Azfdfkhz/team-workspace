// Util Google OAuth + Drive (REST via fetch, tanpa dependency tambahan).
// Izin yang diminta:
//  - drive.file          : upload hasil kerja tugas ke folder yang dibuat aplikasi
//  - drive.readonly      : melihat daftar & info Google Docs/Sheets yang dibagikan ke akun yang terhubung
//  - documents.readonly  : membaca isi Google Docs (halaman Dokumen)
//  - spreadsheets        : membaca Google Sheets dan menulis sel PIC / Deadline / Status (mode Input & Output)
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const GOOGLE_SCOPES = [
  DRIVE_SCOPE,
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
];
/** Izin wajib yang TIDAK diberikan pengguna di layar persetujuan Google (Google membolehkan mencentang sebagian). */
export const missingScopes = (granted: string | undefined | null): string[] => {
  const have = new Set((granted ?? '').split(/\s+/).filter(Boolean));
  return GOOGLE_SCOPES.filter((x) => !have.has(x));
};
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

type Env = Record<string, string | undefined>;
export type GoogleConfig = { clientId: string; clientSecret: string; redirectUri: string };

const REQUIRED = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI', 'INTEGRATION_TOKEN_ENCRYPTION_KEY'];

/** Nama variabel .env yang belum diisi (nilai tidak pernah ditampilkan). */
export const missingConfig = (env: Env = process.env): string[] => REQUIRED.filter((k) => !env[k]?.trim());

export function getConfig(env: Env = process.env): GoogleConfig {
  const missing = missingConfig(env);
  if (missing.length) throw new Error(`Variabel .env.local belum diisi: ${missing.join(', ')}`);
  return { clientId: env.GOOGLE_CLIENT_ID!.trim(), clientSecret: env.GOOGLE_CLIENT_SECRET!.trim(), redirectUri: env.GOOGLE_REDIRECT_URI!.trim() };
}

export const rootFolderName = (env: Env = process.env) => env.GOOGLE_DRIVE_ROOT_FOLDER_NAME?.trim() || 'Team Workspace';

export function buildAuthUrl(cfg: GoogleConfig, state: string): string {
  const u = new URL(AUTH_URL);
  u.search = new URLSearchParams({
    client_id: cfg.clientId, redirect_uri: cfg.redirectUri, response_type: 'code', scope: GOOGLE_SCOPES.join(' '),
    access_type: 'offline',   // minta refresh token
    prompt: 'consent',        // paksa Google mengirim refresh token walau sebelumnya pernah setuju
    state,
  }).toString();
  return u.toString();
}

export async function googleError(res: Response): Promise<Error> {
  let detail = `HTTP ${res.status}`;
  try {
    const j = await res.json();
    detail = j.error_description ?? (typeof j.error === 'string' ? j.error : j.error?.message) ?? detail;
  } catch { /* body bukan JSON */ }
  return new Error(`Google menolak permintaan: ${detail}`);
}

async function tokenRequest(body: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; scope?: string }> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(), cache: 'no-store',
  });
  if (!res.ok) throw await googleError(res);
  return res.json();
}

export async function exchangeCode(cfg: GoogleConfig, code: string) {
  const t = await tokenRequest({
    code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri, grant_type: 'authorization_code',
  });
  return { accessToken: t.access_token, refreshToken: t.refresh_token, scope: t.scope };
}

/** Dipakai tahap upload: tukar refresh token (hasil dekripsi) menjadi access token jangka pendek. */
export async function refreshAccessToken(cfg: GoogleConfig, refreshToken: string): Promise<string> {
  const t = await tokenRequest({
    refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret, grant_type: 'refresh_token',
  });
  return t.access_token;
}

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

export async function getAccountEmail(accessToken: string): Promise<string> {
  const res = await fetch(`${DRIVE_API}/about?fields=user(emailAddress)`, { headers: auth(accessToken), cache: 'no-store' });
  if (!res.ok) throw await googleError(res);
  const email = (await res.json())?.user?.emailAddress;
  if (!email) throw new Error('Tidak bisa membaca email akun Google yang terhubung.');
  return String(email);
}

/** Pakai folder akar yang sudah ada bila masih valid (belum dihapus/dibuang ke sampah); jika tidak, buat baru. */
export async function findOrCreateRootFolder(accessToken: string, name: string, existingId?: string | null): Promise<string> {
  if (existingId) {
    const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(existingId)}?fields=id,trashed`, { headers: auth(accessToken), cache: 'no-store' });
    if (res.ok) {
      const f = await res.json();
      if (f?.id && !f.trashed) return String(f.id);
    } else if (res.status !== 404) {
      throw await googleError(res);
    }
  }
  const res = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST', headers: { ...auth(accessToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME }), cache: 'no-store',
  });
  if (!res.ok) throw await googleError(res);
  const id = (await res.json())?.id;
  if (!id) throw new Error('Google tidak mengembalikan ID folder.');
  return String(id);
}