import { z } from 'zod';
import { ApiError, ctx, dbError, idParam, json, parseBody, route } from '@/lib/desktop/http';
import { whyTransitionBlocked, type TaskStatus } from '@/lib/permissions/task-status';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';
export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ to: z.enum(['not_started', 'todo', 'in_progress', 'in_review', 'revision', 'completed', 'cancelled']) }));
  // Friendly pre-check (same rules as web); the RPC remains the authority.
  const t = await c.sb.from('tasks').select('status,task_assignees(user_id)').eq('id', id).maybeSingle();
  if (!t.data) throw new ApiError(404, 'not_found', 'Task tidak tersedia.');
  const isAssignee = ((t.data as any).task_assignees ?? []).some((a: any) => a.user_id === c.user.id);
  const why = whyTransitionBlocked((t.data as any).status as TaskStatus, b.to as TaskStatus, c.role, isAssignee);
  if (why) throw new ApiError(409, 'conflict', why);
  const { error } = await c.sb.rpc('change_task_status', { p_task: id, p_to: b.to });
  if (error) dbError(error);
  const sheet_warning = warningOf(await syncTaskToSheet(c.sb, id, ['status']));   // baris Spreadsheet (bila ditautkan)
  return json({ ok: true, status: b.to, sheet_warning });
});
