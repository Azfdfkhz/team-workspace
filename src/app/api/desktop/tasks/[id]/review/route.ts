import { z } from 'zod';
import { ctx, dbError, idParam, json, parseBody, requireMgr, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); idParam(params.id);
  const b = await parseBody(req, z.object({ submission_id: z.string().uuid(), decision: z.enum(['approved', 'revision_requested']), feedback: z.string().max(5000).optional() })
    .refine((v) => v.decision === 'approved' || !!v.feedback?.trim(), { message: 'Feedback wajib diisi untuk permintaan revisi.' }));
  const { error } = await c.sb.rpc('review_submission', { p_submission: b.submission_id, p_decision: b.decision, p_feedback: b.feedback ?? '' });
  if (error) dbError(error);
  return json({ ok: true });
});
