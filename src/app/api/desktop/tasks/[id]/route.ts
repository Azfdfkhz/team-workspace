import { ApiError, ACTIVE, ctx, idParam, json, must, route } from '@/lib/desktop/http';
import { whyTransitionBlocked, TRANSITIONS, type TaskStatus } from '@/lib/permissions/task-status';
import { summarize, TASK_SELECT } from '@/lib/desktop/tasks';
export const dynamic = 'force-dynamic';
const one = (x: any) => (Array.isArray(x) ? x[0] : x);
const att = (v: any) => ({
  id: v.id, source_type: v.source_type ?? (v.external_url ? 'external_link' : v.text_content ? 'text' : v.provider_file_id ? 'google_drive' : 'supabase'), file_name: v.file_name ?? null, mime_type: v.mime_type ?? null,
  file_size: v.file_size ?? null, external_url: v.external_url ?? null, text_preview: v.text_content ? String(v.text_content).slice(0, 500) : null,
});

export const GET = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const t = must(await c.sb.from('tasks').select(`${TASK_SELECT},description,start_at,created_at`).eq('id', id).maybeSingle()) as any;
  if (!t) throw new ApiError(404, 'not_found', 'Task tidak tersedia.');
  const [cl, cm, refs, sub] = await Promise.all([
    c.sb.from('task_checklist_items').select('id,title,done').eq('task_id', id).order('position'),
    c.sb.from('task_comments').select('id,body,created_at,profiles:author_id(display_name)').eq('task_id', id).order('created_at', { ascending: false }).limit(20),
    c.sb.from('task_attachments').select('source_type,attachment_versions(*)').eq('task_id', id).eq('is_reference', true).limit(20),
    c.sb.from('task_submissions').select('id,submission_number,message,submitted_at,submitted_by,profiles:submitted_by(display_name),task_reviews(decision,feedback,reviewed_at,profiles:reviewer_id(display_name)),submission_attachments(attachment_versions(*))')
      .eq('task_id', id).order('submission_number', { ascending: false }).limit(1),
  ]);
  const isAssignee = (t.task_assignees ?? []).some((a: any) => a.user_id === c.user.id);
  const mgr = c.role !== 'member';
  const status = t.status as TaskStatus;
  const allowed = (Object.keys(TRANSITIONS) as TaskStatus[]).filter((to) => to !== status && whyTransitionBlocked(status, to, c.role, isAssignee) === null);
  const s = (must(sub) as any[])[0];
  const review = s ? one(s.task_reviews) : null;
  return json({
    ...summarize(t), description: t.description ?? null, start_at: t.start_at ?? null, created_at: t.created_at,
    checklist: must(cl),
    references: (must(refs) as any[]).flatMap((a) => (a.attachment_versions ?? []).map((v: any) => att({ ...v, source_type: a.source_type }))),
    comments: (must(cm) as any[]).map((m) => ({ id: m.id, author: one(m.profiles)?.display_name ?? '', body: m.body, created_at: m.created_at })),
    latest_submission: s ? {
      id: s.id, number: s.submission_number, message: s.message ?? null, submitted_at: s.submitted_at, submitted_by_name: one(s.profiles)?.display_name ?? '',
      attachments: (s.submission_attachments ?? []).map((x: any) => att(one(x.attachment_versions))),
    } : null,
    latest_review: review ? { decision: review.decision, feedback: review.feedback ?? null, reviewed_at: review.reviewed_at, reviewer_name: one(review.profiles)?.display_name ?? '' } : null,
    allowed_status: allowed,
    can_submit: (isAssignee || mgr) && ['in_progress', 'revision'].includes(status),
    can_revise_own: c.role === 'leader' && status === 'completed' && !!s && s.submitted_by === c.user.id,
    can_review: mgr && status === 'in_review' && !!s && !review && s.submitted_by !== c.user.id,
  });
});

// ---- Edit / hapus tugas (Leader/Management; otorisasi final di database, sama dengan web updateTask & deleteTask) ----
import { z } from 'zod';
import { dbError, parseBody, requireMgr } from '@/lib/desktop/http';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); const id = idParam(params.id);
  const b = await parseBody(req, z.object({
    title: z.string().trim().min(1, 'Judul wajib diisi').max(200, 'Judul maksimal 200 karakter'), description: z.string().max(10000).nullish(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']), due_at: z.string().datetime({ offset: true }).nullish(), project_id: z.string().uuid().nullish() }));
  const { error } = await c.sb.rpc('update_task', { p_task: id, p_title: b.title, p_description: b.description ?? null, p_priority: b.priority, p_due: b.due_at ?? null, p_project: b.project_id ?? null });
  if (error) dbError(error);
  return json({ ok: true, sheet_warning: warningOf(await syncTaskToSheet(c.sb, id, ['name', 'desc', 'deadline'])) });
});
export const DELETE = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); requireMgr(c); const id = idParam(params.id);
  const { error } = await c.sb.rpc('delete_task', { p_task: id });
  if (error) dbError(error);
  return json({ ok: true });
});
