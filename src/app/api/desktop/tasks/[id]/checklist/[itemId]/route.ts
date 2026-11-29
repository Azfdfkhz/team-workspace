import { z } from 'zod';
import { ApiError, ctx, dbError, idParam, json, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const PATCH = route(async (req, { params }: { params: { id: string; itemId: string } }) => {
  const c = await ctx(req); const id = idParam(params.id); const itemId = idParam(params.itemId);
  const b = await parseBody(req, z.object({ done: z.boolean() }));
  const { data, error } = await c.sb.from('task_checklist_items').update({ done: b.done }).eq('id', itemId).eq('task_id', id).select('id');
  if (error) dbError(error);
  if (!data?.length) throw new ApiError(403, 'forbidden', 'Anda tidak dapat mengubah checklist ini.');
  return json({ ok: true });
});
