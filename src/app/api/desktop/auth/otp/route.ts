import { z } from 'zod';
import { anonClient, json, parseBody, route, ApiError } from '@/lib/desktop/http';
import { authFail } from '../_session';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const b = await parseBody(req, z.object({ email: z.string().email('Email tidak valid') }));
  // shouldCreateUser:false -> desktop cannot be used to self-register accounts.
  const { error } = await anonClient().auth.signInWithOtp({ email: b.email.trim(), options: { shouldCreateUser: false } });
  if (error) { const f = authFail(error, 'Tidak dapat mengirim kode.'); throw new ApiError(f.status, 'validation', f.text); }
  return json({ ok: true });
});
