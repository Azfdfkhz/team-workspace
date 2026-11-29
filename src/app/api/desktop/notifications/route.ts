import { z } from 'zod';
import { ctx, json, must, parseQuery, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const GET = route(async (req) => {
  const c = await ctx(req);
  const q = parseQuery(req, z.object({ unread: z.enum(['1', '0']).optional(), limit: z.coerce.number().int().min(1).max(50).default(30) }));
  let list = c.sb.from('notifications').select('id,event_type,title,resource_type,resource_id,read_at,created_at').eq('recipient_id', c.user.id);
  if (q.unread === '1') list = list.is('read_at', null);
  const [items, unread] = await Promise.all([
    list.order('created_at', { ascending: false }).limit(q.limit),
    c.sb.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', c.user.id).is('read_at', null),
  ]);
  return json({ items: must(items), unread_count: unread.count ?? 0 });
});
