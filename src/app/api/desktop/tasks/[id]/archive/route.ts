import { z } from 'zod';
import { ctx, dbError, idParam, json, parseBody, requireMgr, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ archived: z.boolean() }));
  const { error } = await c.sb.rpc('set_task_archived', { p_task: id, p_archived: b.archived });
  if (error) dbError(error);
  return json({ ok: true });
});
