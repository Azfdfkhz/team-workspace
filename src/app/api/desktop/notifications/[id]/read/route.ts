import { ctx, dbError, idParam, json, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const PATCH = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const { error } = await c.sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).eq('recipient_id', c.user.id).is('read_at', null);
  if (error) dbError(error);
  return json({ ok: true });
});
