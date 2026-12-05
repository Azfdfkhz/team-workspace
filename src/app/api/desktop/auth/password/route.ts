import { z } from 'zod';
import { anonClient, json, parseBody, route, ApiError } from '@/lib/desktop/http';
import { authFail, sessionOut } from '../_session';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const b = await parseBody(req, z.object({ email: z.string().email('Email tidak valid'), password: z.string().min(1, 'Password wajib diisi') }));
  const { data, error } = await anonClient().auth.signInWithPassword({ email: b.email.trim(), password: b.password });
  if (error || !data.session) { const f = authFail(error, 'Login gagal.'); throw new ApiError(f.status, 'unauthorized', f.text); }
  return json(sessionOut(data.session));
});
