'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import Avatar from './Avatar';
import WorkspaceSwitcher, { type WsItem } from './WorkspaceSwitcher';

export type NavProject = { id: string; name: string; count: number; color: string; href: string };
type Props = {
  workspace: string; roleLabel: string; memberCount: number; myCount: number; reviewCount: number;
  showAllTasks: boolean; mgr: boolean; workspaces: WsItem[]; canCreateWorkspace: boolean; projects: NavProject[]; userName: string; wsInitials: string; signOut: ReactNode;
};
type Item = { href: string; label: string; icon: string; badge?: number };

export default function Nav({ workspace, roleLabel, memberCount, myCount, reviewCount, showAllTasks, mgr, workspaces, canCreateWorkspace, projects, userName, wsInitials, signOut }: Props) {
  const p = usePathname();
  const on = (h: string) => (h === '/' ? p === '/' : p.startsWith(h));
  const main: Item[] = [
    { href: '/', label: 'Dashboard', icon: 'dashboard' },
    { href: '/my-tasks', label: 'Tugas Saya', icon: 'tasks', badge: myCount },
    ...(showAllTasks ? [{ href: '/tasks', label: 'Semua Tugas', icon: 'tasks', badge: reviewCount }] : []),
    { href: '/calendar', label: 'Kalender', icon: 'calendar' },
    { href: '/documents', label: 'Dokumen', icon: 'file' },
  ];
  // Calm Productivity: pencatatan waktu pribadi (tanpa lencana angka — tidak ada yang perlu "dikejar").
  const fokus: Item[] = [
    { href: '/focus', label: 'Focus', icon: 'clock' },
    { href: '/time', label: 'Riwayat Waktu', icon: 'history' },
    { href: '/insights', label: 'Insights', icon: 'chart' },
  ];
  const ws: Item[] = [
    ...(mgr ? [{ href: '/team', label: 'Team', icon: 'users' }] : []),
    { href: '/activity', label: 'Aktivitas', icon: 'activity' },
    { href: '/settings', label: 'Pengaturan', icon: 'settings' },
  ];
  const mobile: Item[] = [
    { href: '/', label: 'Home', icon: 'dashboard' }, { href: '/my-tasks', label: 'Tugas', icon: 'tasks', badge: myCount },
    { href: '/documents', label: 'Dokumen', icon: 'file' }, { href: '/calendar', label: 'Kalender', icon: 'calendar' }, { href: '/more', label: 'Lainnya', icon: 'more' },
  ];
    // Sesuai mockup halaman "Tugas Saya": menu Dashboard tampil hijau tebal (tanpa latar) di halaman itu.
  // Hapus baris di bawah bila ingin Dashboard selalu abu-abu kecuali sedang dibuka.
  const hijauSaja = (h: string) => h === '/' && p.startsWith('/my-tasks');
  const link = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}
      className={`flex h-[42px] items-center gap-3 rounded-xl px-3.5 text-sm transition-colors ${on(i.href) ? 'bg-primary-soft font-semibold text-primary-dark' : hijauSaja(i.href) ? 'font-semibold text-primary-dark' : 'font-medium text-muted hover:bg-sunken hover:text-ink'}`}>
      <Icon name={i.icon} className="h-5 w-5 shrink-0" />{i.label}
      {!!i.badge && <span className="ml-auto flex h-5 min-w-6 items-center justify-center rounded-full bg-bad px-1.5 text-[11px] font-bold text-white" aria-label={`${i.badge} perlu perhatian`}>{i.badge}</span>}
    </Link>
  );
  const head = 'px-3.5 text-[11px] font-semibold uppercase leading-none tracking-[.08em] text-muted';

  return (
    <>
      <aside className="fixed bottom-5 left-5 top-5 z-20 hidden w-[264px] flex-col overflow-y-auto rounded-[28px] bg-surface p-5 shadow-card lg:flex [&>*]:shrink-0">
        <Link href="/" className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-xl font-bold text-on-primary">T</span>
          <span className="text-xl font-bold tracking-tight text-ink">Teamspace</span>
        </Link>
        <div className="mb-[26px]">
          <WorkspaceSwitcher items={workspaces} canCreate={canCreateWorkspace} summary={<>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-xs font-bold text-primary-dark">{wsInitials}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-tight text-ink">{workspace}</p><p className="truncate text-xs leading-tight text-muted">{roleLabel} · {memberCount} anggota</p></div></>} />
        </div>
        <p className={`${head} mb-2.5`}>Utama</p>
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">{main.map(link)}</nav>

        <p className={`${head} mb-2.5 mt-5`}>Fokus</p>
        <nav aria-label="Fokus" className="flex flex-col gap-1">{fokus.map(link)}</nav>

        <div className="mb-0 mt-4 flex h-6 items-center justify-between pr-1.5">
          <Link href="/projects" className={`${head} hover:text-ink`}>Project</Link>
          {mgr && <Link href="/projects" aria-label="Tambah project" className="flex h-6 w-6 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Icon name="plus" className="h-4 w-4" /></Link>}
        </div>
        <nav aria-label="Project" className="flex flex-col">
          {projects.map((pr) => (
            <Link key={pr.id} href={pr.href} className="flex h-[39px] items-center gap-3 rounded-xl px-3.5 text-sm text-muted transition-colors hover:bg-sunken hover:text-ink">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: pr.color }} /><span className="truncate">{pr.name}</span>
              <span className="ml-auto text-sm">{pr.count}</span>
            </Link>))}
          {!projects.length && <p className="px-3.5 py-1 text-sm text-muted">Belum ada project.</p>}
        </nav>

        <p className={`${head} mb-1 mt-5`}>Workspace</p>
        <nav aria-label="Workspace" className="flex flex-col gap-1">{ws.map(link)}</nav>

        <div className="relative mt-auto flex items-center gap-3 pt-6">
          <Avatar name={userName} size="lg" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-tight text-ink">{userName}</p><p className="text-xs leading-tight text-muted">{roleLabel}</p></div>
          <details className="group relative">
            <summary aria-label="Menu akun" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-xl text-muted hover:bg-sunken hover:text-ink [&::-webkit-details-marker]:hidden"><Icon name="more" className="h-5 w-5" /></summary>
            <div className="absolute bottom-11 right-0 w-36 rounded-2xl border border-line bg-surface p-1.5 shadow-card">{signOut}</div>
          </details>
        </div>
      </aside>

      <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {mobile.map((i) => (
          <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] transition-colors ${on(i.href) ? 'font-semibold text-primary-dark' : 'text-muted hover:text-ink'}`}>
            <Icon name={i.icon} className="h-5 w-5" />{i.label}
            {!!i.badge && <span className="absolute right-[28%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-semibold text-white" aria-label={`${i.badge} perlu perhatian`}>{i.badge}</span>}
          </Link>))}
      </nav>
    </>
  );
}