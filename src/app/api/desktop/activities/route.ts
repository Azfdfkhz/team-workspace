import { z } from 'zod';
import { ctx, json, must, parseQuery, route } from '@/lib/desktop/http';
import { describeActivity } from '@/lib/activity';
export const dynamic = 'force-dynamic';

/** Kelompok filter (chip di island) -> event_type di activity_logs. Sama dengan yang dicatat halaman Activity di web. */
const GROUPS: Record<string, string[]> = {
  created: ['task.created'],
  status: ['task.status_changed'],
  submit: ['submission.created'],
  review: ['review.approved', 'review.revision_requested'],
  comment: ['comment.added'],
  edit: ['task.updated', 'task.assigned', 'task.archived', 'task.restored'],
};
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

// Aktivitas workspace (sumber data yang sama dengan halaman Activity di web). Dibatasi RLS; cursor = created_at item terakhir.
export const GET = route(async (req) => {
  const c = await ctx(req);
  const q = parseQuery(req, z.object({ type: z.string().max(20).optional(), cursor: z.string().datetime({ offset: true }).optional(), limit: z.coerce.number().int().min(1).max(50).default(20) }));
  let query = c.sb.from('activity_logs').select('id,event_type,resource_type,resource_id,metadata,created_at,profiles:actor_id(display_name)').order('created_at', { ascending: false }).limit(q.limit + 1);
  const types = q.type ? GROUPS[q.type] : undefined;
  if (types) query = query.in('event_type', types);
  if (q.cursor) query = query.lt('created_at', q.cursor);
  const rows = must(await query) as any[];
  const page = rows.slice(0, q.limit);
  const ids = [...new Set(page.filter((l) => l.resource_type === 'task' && l.resource_id).map((l) => l.resource_id as string))];
  const titles = new Map<string, string>();
  if (ids.length) for (const t of (must(await c.sb.from('tasks').select('id,title').in('id', ids)) as any[])) titles.set(t.id, t.title);
  return json({
    items: page.map((l) => {
      const title = l.resource_type === 'task' ? titles.get(l.resource_id) ?? null : null;
      return {
        id: l.id, event_type: l.event_type, created_at: l.created_at,
        actor_name: one(l.profiles)?.display_name ?? null,
        task: title && l.resource_id ? { id: l.resource_id, title } : null,
        summary: describeActivity(l, title),
      };
    }),
    next_cursor: rows.length > q.limit ? page[page.length - 1]?.created_at ?? null : null,
  });
});
