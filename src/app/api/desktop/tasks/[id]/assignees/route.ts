import { z } from 'zod';
import { ctx, dbError, idParam, json, parseBody, requireMgr, route } from '@/lib/desktop/http';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';
export const PUT = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ assignee_ids: z.array(z.string().uuid()).max(50) }));
  const { error } = await c.sb.rpc('set_task_assignees', { p_task: id, p_assignees: b.assignee_ids });
  if (error) dbError(error);
  return json({ ok: true, sheet_warning: warningOf(await syncTaskToSheet(c.sb, id, ['pic', 'status'])) });
});
