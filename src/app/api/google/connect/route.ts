import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { getCtx } from '@/lib/auth/session';
import { buildAuthUrl, getConfig, missingConfig } from '@/lib/google/oauth';

export const dynamic = 'force-dynamic';

/** Langkah 1: Leader diarahkan ke halaman persetujuan Google. `state` acak disimpan di cookie untuk mencegah CSRF. */
export async function GET(req: Request) {
  const { member } = await getCtx();   // belum login -> diarahkan ke /login
  const origin = new URL(req.url).origin;
  const to = (path: string, msg: string) => NextResponse.redirect(new URL(`${path}?error=${encodeURIComponent(msg)}`, origin));

  if (member?.role !== 'leader') return to('/', 'Hanya Leader yang dapat menghubungkan Google Drive.');
  const missing = missingConfig();
  if (missing.length) return to('/settings', `Variabel .env.local belum diisi: ${missing.join(', ')}`);

  const state = randomBytes(24).toString('hex');
  const res = NextResponse.redirect(buildAuthUrl(getConfig(), state));
  res.cookies.set('g_oauth_state', state, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api/google', maxAge: 600,
  });
  return res;
}