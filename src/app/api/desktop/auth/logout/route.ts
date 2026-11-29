import { json, route, ApiError } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const token = /^Bearer (.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) throw new ApiError(401, 'unauthorized', 'Sesi tidak valid.');
  // Revoke only this session (scope=local) via GoTrue; no service-role key needed.
  await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/logout?scope=local`, {
    method: 'POST', headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, Authorization: `Bearer ${token}` },
  }).catch(() => null);
  return json({ ok: true });
});
