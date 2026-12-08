import { requireMember } from '@/lib/auth/session';
import { PageHeader, Empty, fmt, arr } from '@/components/ui';
import { describeActivity, colorFor, initials } from '@/lib/activity';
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
      {!data?.length ? <Empty>Belum ada aktivitas.</Empty> : <div className="card divide-y divide-line !p-2 sm:!p-3">{data.map((l: any) => { const actor = arr<any>(l.profiles)[0]?.display_name ?? 'Sistem'; return (
        <div key={l.id} className="flex items-start gap-3 px-3 py-3 text-sm">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-ink" style={{ background: `${colorFor(actor)}33` }}>{initials(actor)}</span>
          <p className="min-w-0 flex-1 leading-snug text-ink"><b className="font-semibold">{actor}</b> {describeActivity(l, l.resource_type === 'task' ? titles.get(l.resource_id) : null)}</p>
          <span className="shrink-0 pt-0.5 text-xs text-muted">{fmt(l.created_at)}</span></div>); })}</div>}
    </>
  );
}
