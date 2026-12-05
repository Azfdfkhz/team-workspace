import { ctx, json, route, must, isMgr, ACTIVE } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const GET = route(async (req) => {
  const c = await ctx(req);
  const [prof, mine, unread, inReview] = await Promise.all([
    c.sb.from('profiles').select('display_name,email').eq('id', c.user.id).maybeSingle(),
    c.sb.from('task_assignees').select('tasks!inner(id,status,due_at,archived_at)').eq('user_id', c.user.id).limit(500),
    c.sb.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', c.user.id).is('read_at', null),
    isMgr(c.role) ? c.sb.from('tasks').select('id', { count: 'exact', head: true }).eq('status', 'in_review').is('archived_at', null) : Promise.resolve(null),
  ]);
  const tasks = (must(mine) as any[]).map((r) => (Array.isArray(r.tasks) ? r.tasks[0] : r.tasks)).filter((t) => t && !t.archived_at && ACTIVE.includes(t.status));
  const now = Date.now();
  const mineInReview = tasks.filter((t) => t.status === 'in_review').length;
  return json({
    user: { id: c.user.id, email: (prof.data as any)?.email ?? c.user.email ?? '', display_name: (prof.data as any)?.display_name ?? c.user.email?.split('@')[0] ?? '' },
    workspace: { id: c.wsId, name: c.wsName }, role: c.role,
    stats: {
      open: tasks.length,
      overdue: tasks.filter((t) => t.due_at && new Date(t.due_at).getTime() < now).length,
      in_review: inReview ? (inReview.count ?? 0) : mineInReview,
      revision: tasks.filter((t) => t.status === 'revision').length,
      unread: unread.count ?? 0,
    },
  });
});
