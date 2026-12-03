import { z } from 'zod';
import { ctx, dbError, idParam, json, parseBody, requireMgr, route } from '@/lib/desktop/http';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); const tid = idParam(params.id);
  const b = await parseBody(req, z.object({ submission_id: z.string().uuid(), decision: z.enum(['approved', 'revision_requested']), feedback: z.string().max(5000).optional() })
    .refine((v) => v.decision === 'approved' || !!v.feedback?.trim(), { message: 'Feedback wajib diisi untuk permintaan revisi.' }));
  const { error } = await c.sb.rpc('review_submission', { p_submission: b.submission_id, p_decision: b.decision, p_feedback: b.feedback ?? '' });
  if (error) dbError(error);
  const sheet_warning = warningOf(await syncTaskToSheet(c.sb, tid, ['status']));
  return json({ ok: true, sheet_warning });
});
