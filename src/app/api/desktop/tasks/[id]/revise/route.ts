import { ctx, dbError, idParam, json, route } from '@/lib/desktop/http';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';
// Leader membuka revisi untuk hasil yang ia kirim sendiri (completed -> revision). Aturan dicek di database.
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const { error } = await c.sb.rpc('request_own_revision', { p_task: id, p_note: null });
  if (error) dbError(error);
  const sheet_warning = warningOf(await syncTaskToSheet(c.sb, id, ['status']));
  return json({ ok: true, status: 'revision', sheet_warning });
});
