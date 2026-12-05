import { z } from 'zod';
import { anonClient, json, parseBody, route, ApiError } from '@/lib/desktop/http';
import { authFail, sessionOut } from '../_session';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const b = await parseBody(req, z.object({ email: z.string().email(), token: z.string().trim().regex(/^\d{4,10}$/, 'Kode OTP harus berupa angka') }));
  const { data, error } = await anonClient().auth.verifyOtp({ email: b.email.trim(), token: b.token, type: 'email' });
  if (error || !data.session) { const f = authFail(error, 'Verifikasi gagal.'); throw new ApiError(f.status, 'unauthorized', f.text); }
  return json(sessionOut(data.session));
});
