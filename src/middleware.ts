import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
// /api/desktop authenticates itself with a Bearer token (no cookies), so the cookie redirect must not apply to it.
const PUBLIC = ['/login', '/auth', '/invite', '/api/desktop', '/styleguide']; // /styleguide: 404 di produksi (lihat halamannya)
export async function middleware(req: NextRequest) {
  // Bila Supabase mengembalikan ?code=... ke halaman lain (mis. Redirect URL belum didaftarkan), teruskan ke /auth/callback
  // supaya login Google tetap selesai, bukan dibuang ke halaman login.
  const kode = req.nextUrl.searchParams.get('code');
  if (kode && req.nextUrl.pathname === '/') return NextResponse.redirect(new URL(`/auth/callback?code=${encodeURIComponent(kode)}`, req.url));
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: Array<{ name: string; value: string; options: CookieOptions }>) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await sb.auth.getUser();
  const open = PUBLIC.some((p) => req.nextUrl.pathname.startsWith(p));
  if (!user && !open) return NextResponse.redirect(new URL('/login', req.url));
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|fonts/).*)'] };