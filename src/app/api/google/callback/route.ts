import { timingSafeEqual } from 'crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { getCtx } from '@/lib/auth/session';
import { encryptSecret } from '@/lib/google/crypto';
import { exchangeCode, findOrCreateRootFolder, getAccountEmail, getConfig, missingScopes, rootFolderName } from '@/lib/google/oauth';

export const dynamic = 'force-dynamic';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Langkah 2: Google mengembalikan `code`. Ditukar menjadi token, folder akar disiapkan, token disimpan TERENKRIPSI. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const done = (path: string) => {
    const res = NextResponse.redirect(new URL(path, url.origin));
    res.cookies.set('g_oauth_state', '', { path: '/api/google', maxAge: 0 });   // state sekali pakai
    return res;
  };
  const fail = (msg: string) => done(`/settings?tab=integrasi&error=${encodeURIComponent(msg)}`);

  const { sb, member } = await getCtx();
  if (member?.role !== 'leader') return done(`/?error=${encodeURIComponent('Hanya Leader yang dapat menghubungkan Google Drive.')}`);

  const googleError = url.searchParams.get('error');
  if (googleError) return fail(googleError === 'access_denied' ? 'Penghubungan dibatalkan di halaman Google.' : `Google mengembalikan error: ${googleError}`);

  const state = url.searchParams.get('state') ?? '';
  const saved = req.cookies.get('g_oauth_state')?.value ?? '';
  if (!state || !saved || !same(state, saved)) return fail('Sesi penghubungan tidak valid atau sudah kedaluwarsa. Silakan coba lagi.');

  const code = url.searchParams.get('code');
  if (!code) return fail('Google tidak mengirim kode otorisasi. Silakan coba lagi.');

  try {
    const cfg = getConfig();
    const tokens = await exchangeCode(cfg, code);
    if (!tokens.refreshToken) {
      return fail('Google tidak memberi izin akses jangka panjang. Buka myaccount.google.com/permissions, cabut akses aplikasi ini, lalu hubungkan lagi.');
    }
    if (missingScopes(tokens.scope).length) {
      return fail('Izin Google belum lengkap. Pada layar persetujuan Google, centang SEMUA izin (Drive, Docs, Sheets), lalu hubungkan lagi.');
    }
    const email = await getAccountEmail(tokens.accessToken);

    // Akun sama + folder lama masih ada -> dipakai ulang (tidak membuat folder ganda saat hubungkan ulang).
    const { data: current } = await sb.rpc('drive_status');
    const prev = (current as { account_email: string | null; root_folder_id: string | null }[] | null)?.[0];
    const reuse = prev?.account_email && prev.account_email.toLowerCase() === email.toLowerCase() ? prev.root_folder_id : null;
    const rootId = await findOrCreateRootFolder(tokens.accessToken, rootFolderName(), reuse);

    const { error } = await sb.rpc('save_drive_connection', {
      p_email: email, p_encrypted_token: encryptSecret(tokens.refreshToken), p_root_folder: rootId,
    });
    if (error) return fail(`Gagal menyimpan koneksi: ${error.message}`);
    return done('/settings?tab=integrasi&drive=connected');
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Terjadi kesalahan saat menghubungkan Google Drive.');
  }
}