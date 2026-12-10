import Link from 'next/link';
import { requireMember, isMgr, perm, roleLabel } from '@/lib/auth/session';
import { MEMBER_LIHAT_SEMUA_TUGAS } from '@/lib/fitur';
import WorkspaceSwitcher from '@/components/WorkspaceSwitcher';
import { PageHeader } from '@/components/ui';
import Icon from '@/components/Icon';
import { signOut } from '../actions';
export default async function More() {
  const { member, user, workspaces } = await requireMember();
  const aktif = workspaces.find((w) => w.is_active);
  // Daftar ini = semua menu sidebar yang tidak ada di bilah bawah, dengan nama dan aturan izin yang sama.
  const links: [string, string][] = [
    ['/projects', 'Projects'],
    ...((perm(member, 'viewAll') || MEMBER_LIHAT_SEMUA_TUGAS) ? [['/tasks', 'Semua Tugas'] as [string, string]] : []),
    ['/focus', 'Fokus'], ['/time', 'Riwayat Waktu'], ['/insights', 'Insights'],
    ...(isMgr(member.role) ? [['/team', 'Team'] as [string, string]] : []),
    ['/activity', 'Aktivitas'], ['/notifications', 'Notifikasi'], ['/search', 'Pencarian'], ['/settings', 'Pengaturan'],
  ];
  return (
    <>
      <PageHeader title="Lainnya" sub={user.email ?? ''} />
      <div className="mb-4"><WorkspaceSwitcher items={workspaces} canCreate={member.role === 'leader'}
        summary={<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{aktif?.name ?? 'Workspace'}</p><p className="truncate text-xs text-muted">{roleLabel(member)}</p></div>} /></div>
      <div className="card divide-y divide-line !p-2">{links.map(([h, l]) => <Link key={h} href={h} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 text-sm font-medium text-ink transition-colors hover:bg-sunken">{l}<Icon name="right" className="h-4 w-4 text-muted" /></Link>)}</div>
      <form action={signOut} className="mt-4"><button className="btn w-full">Keluar</button></form>
    </>
  );
}