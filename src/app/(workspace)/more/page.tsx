import Link from 'next/link';
import { requireMember, isMgr, roleLabel } from '@/lib/auth/session';
import WorkspaceSwitcher from '@/components/WorkspaceSwitcher';
import { PageHeader } from '@/components/ui';
import { signOut } from '../actions';
export default async function More() {
  const { member, user, workspaces } = await requireMember();
  const aktif = workspaces.find((w) => w.is_active);
  const links = [['/projects', 'Projects'], ['/calendar', 'Calendar'], ['/focus', 'Focus'], ['/time', 'Riwayat Waktu'], ['/insights', 'Insights'], ['/activity', 'Activity'],
    ...(isMgr(member.role) ? [['/tasks', 'All Tasks'], ['/team', 'Team']] : []), ['/settings', 'Settings']];
  return (
    <>
      <PageHeader title="Lainnya" sub={user.email ?? ''} />
      <div className="mb-4"><WorkspaceSwitcher items={workspaces} canCreate={member.role === 'leader'}
        summary={<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{aktif?.name ?? 'Workspace'}</p><p className="truncate text-xs text-muted">{roleLabel(member)}</p></div>} /></div>
      <div className="card divide-y divide-line">{links.map(([h, l]) => <Link key={h} href={h} className="block py-3 text-sm">{l}</Link>)}</div>
      <form action={signOut} className="mt-4"><button className="btn w-full">Keluar</button></form>
    </>
  );
}