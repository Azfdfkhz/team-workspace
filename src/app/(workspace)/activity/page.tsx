import { requireMember } from '@/lib/auth/session';
import { PageHeader, Empty, fmt, arr } from '@/components/ui';
import { describeActivity } from '@/lib/activity';
export default async function Activity() {
  const { sb } = await requireMember();
  const { data } = await sb.from('activity_logs').select('id,event_type,resource_type,resource_id,metadata,created_at,profiles:actor_id(display_name)')
    .order('created_at', { ascending: false }).limit(100);
  const ids = [...new Set((data ?? []).filter((l: any) => l.resource_type === 'task').map((l: any) => l.resource_id))];
  const { data: ts } = ids.length ? await sb.from('tasks').select('id,title').in('id', ids) : { data: [] as any[] };
  const titles = new Map((ts ?? []).map((t: any) => [t.id, t.title as string]));
  return (
    <>
      <PageHeader title="Activity" />
      {!data?.length ? <Empty>Belum ada aktivitas.</Empty> : <div className="card divide-y divide-line">{data.map((l: any) => (
        <div key={l.id} className="flex justify-between gap-3 py-2 text-sm"><span><b>{arr<any>(l.profiles)[0]?.display_name ?? 'Sistem'}</b> {describeActivity(l, l.resource_type === 'task' ? titles.get(l.resource_id) : null)}</span>
          <span className="shrink-0 text-xs text-muted">{fmt(l.created_at)}</span></div>))}</div>}
    </>
  );
}
