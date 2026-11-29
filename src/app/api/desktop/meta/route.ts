import { ctx, json, route, must, requireMgr } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export const GET = route(async (req) => {
  const c = await ctx(req); requireMgr(c);
  const [m, p] = await Promise.all([
    c.sb.from('workspace_members').select('user_id,profiles(display_name,email)').eq('role', 'member').eq('status', 'active').limit(200),
    c.sb.from('projects').select('id,name').order('name').limit(200),
  ]);
  const one = (x: any) => (Array.isArray(x) ? x[0] : x);
  return json({
    members: (must(m) as any[]).map((r) => ({ user_id: r.user_id, display_name: one(r.profiles)?.display_name ?? '', email: one(r.profiles)?.email ?? '' })),
    projects: must(p),
  });
});
