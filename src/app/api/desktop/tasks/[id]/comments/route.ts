import { z } from 'zod';
import { ctx, idParam, json, must, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ body: z.string().trim().min(1, 'Komentar kosong').max(5000) }));
  const r = must(await c.sb.from('task_comments').insert({ workspace_id: c.wsId, task_id: id, author_id: c.user.id, body: b.body }).select('id').single()) as any;
  return json({ id: r.id }, 201);
});
