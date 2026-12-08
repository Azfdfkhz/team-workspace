import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { PageHeader, Empty, fmt } from '@/components/ui';
import { markAllRead } from '../actions';
export default async function Notifications() {
  const { sb, user } = await requireMember();
  const { data } = await sb.from('notifications').select('*').eq('recipient_id', user.id).order('created_at', { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title="Notifikasi" action={<form action={markAllRead}><button className="btn">Tandai semua dibaca</button></form>} />
      {!data?.length ? <Empty>Tidak ada notifikasi.</Empty> : <div className="space-y-2">{data.map((n: any) => (
        <Link key={n.id} href={n.resource_type === 'task' ? `/tasks/${n.resource_id}` : '/'} className={`card flex items-start gap-3.5 text-sm transition-colors hover:border-primary ${n.read_at ? '' : 'border-primary/40 bg-primary-light'}`}>
          <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read_at ? 'bg-line-strong' : 'bg-primary'}`} />
          <span className="min-w-0 flex-1"><span className="block font-medium leading-snug text-ink">{n.title}</span><span className="mt-1 block text-xs text-muted">{!n.read_at && <b className="mr-1.5 font-semibold text-primary-dark">Baru</b>}{fmt(n.created_at)}</span></span></Link>))}</div>}
    </>
  );
}
