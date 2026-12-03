import { z } from 'zod';
import { ApiError, ctx, dbError, json, must, parseBody, route } from '@/lib/desktop/http';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const c = await ctx(req);
  const b = await parseBody(req, z.object({
    task_id: z.string().uuid(), message: z.string().max(5000).optional(), text: z.string().max(20000).optional(),
    link: z.string().max(2000).optional(), version_ids: z.array(z.string().uuid()).max(20).default([]),
  }));
  const link = b.link?.trim();
  if (link && !z.string().url().regex(/^https?:\/\//i).safeParse(link).success) throw new ApiError(422, 'validation', 'URL tidak valid');
  const ids = [...b.version_ids];
  const addVersion = async (source: 'text' | 'external_link', v: Record<string, unknown>) => {
    const a = must(await c.sb.from('task_attachments').insert({ workspace_id: c.wsId, task_id: b.task_id, uploaded_by: c.user.id, source_type: source }).select('id').single()) as any;
    const r = must(await c.sb.from('attachment_versions').insert({ workspace_id: c.wsId, attachment_id: a.id, version_number: 1, created_by: c.user.id, ...v }).select('id').single()) as any;
    ids.push(r.id);
  };
  // Cheap pre-check so we don't create orphan attachments for a task that can't be submitted.
  const t = must(await c.sb.from('tasks').select('status').eq('id', b.task_id).maybeSingle()) as any;
  if (!t) throw new ApiError(404, 'not_found', 'Task tidak tersedia.');
  if (!['in_progress', 'revision'].includes(t.status)) throw new ApiError(409, 'conflict', 'Task harus berstatus In Progress atau Revision untuk dikirim.');
  if (b.text?.trim()) await addVersion('text', { text_content: b.text.trim(), file_name: 'Teks' });
  if (link) await addVersion('external_link', { external_url: link, file_name: link });
  // submit_for_review locks the task row and flips status -> a repeated click cannot create a second submission.
  const { data, error } = await c.sb.rpc('submit_for_review', { p_task: b.task_id, p_message: b.message ?? '', p_versions: ids });
  if (error) dbError(error);
  const sheet_warning = warningOf(await syncTaskToSheet(c.sb, b.task_id, ['status', 'link']));   // status Direview + link file terbaru
  return json({ submission_id: data, sheet_warning }, 201);
});
