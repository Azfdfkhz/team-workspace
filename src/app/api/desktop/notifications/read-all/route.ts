import { ctx, dbError, json, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const POST = route(async (req) => {
  const c = await ctx(req);
  const { error } = await c.sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', c.user.id).is('read_at', null);
  if (error) dbError(error);
  return json({ ok: true });
});
