import { z } from 'zod';
import { ctx, idParam, json, must, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ body: z.string().trim().min(1, 'Komentar kosong').max(5000) }));
  const cid = must(await c.sb.rpc('add_comment', { p_task: id, p_body: b.body })) as string;   // lewat RPC: notifikasi + activity log dibuat di database
  return json({ id: cid }, 201);
});
