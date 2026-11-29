import { z } from 'zod';
import { anonClient, json, parseBody, route, ApiError } from '@/lib/desktop/http';
import { sessionOut } from '../_session';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const b = await parseBody(req, z.object({ refresh_token: z.string().min(10) }));
  const { data, error } = await anonClient().auth.refreshSession({ refresh_token: b.refresh_token });
  if (error || !data.session) throw new ApiError(401, 'unauthorized', 'Sesi kedaluwarsa. Silakan masuk kembali.');
  return json(sessionOut(data.session));
});
