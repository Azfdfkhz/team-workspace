'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';

export type NavProject = { id: string; name: string; count: number; color: string; href: string };
type Props = {
  workspace: string; roleLabel: string; memberCount: number; myCount: number; mgr: boolean;
  projects: NavProject[]; userName: string; initials: string; wsInitials: string; signOut: ReactNode;
};
type Item = { href: string; label: string; icon: string; badge?: number };

export default function Nav({ workspace, roleLabel, memberCount, myCount, mgr, projects, userName, initials, wsInitials, signOut }: Props) {
  const p = usePathname();
  const on = (h: string) => (h === '/' ? p === '/' : p.startsWith(h));
  const main: Item[] = [
    { href: '/', label: 'Dashboard', icon: 'dashboard' },
    { href: '/my-tasks', label: 'Tugas Saya', icon: 'tasks', badge: myCount },
    ...(mgr ? [{ href: '/tasks', label: 'Semua Tugas', icon: 'list' }] : []),
    { href: '/calendar', label: 'Kalender', icon: 'calendar' },
    { href: '/documents', label: 'Dokumen', icon: 'file' },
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
  const link = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[15px] transition-colors ${on(i.href) ? 'bg-primary-light font-semibold text-primary' : 'text-muted hover:bg-sunken hover:text-ink'}`}>
      <Icon name={i.icon} className="h-[22px] w-[22px] shrink-0" />{i.label}
      {!!i.badge && <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-bad px-1.5 text-xs font-semibold text-white" aria-label={`${i.badge} tugas aktif`}>{i.badge}</span>}
    </Link>
  );
  const head = 'px-3.5 text-[11px] font-semibold uppercase tracking-[.14em] text-muted';

  return (
    <>
      <aside className="fixed bottom-4 left-4 top-4 z-20 hidden w-[272px] flex-col overflow-y-auto rounded-[28px] bg-surface p-5 md:flex">
        <Link href="/" className="mb-5 flex items-center gap-3 px-1">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-on-primary">T</span>
          <span className="text-2xl font-bold tracking-tight text-ink">Teamspace</span>
        </Link>
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-sunken px-3 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-sm font-bold text-primary">{wsInitials}</span>
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{workspace}</p><p className="truncate text-xs text-muted">{roleLabel} · {memberCount} anggota</p></div>
        </div>
        <p className={`${head} mb-2`}>Utama</p>
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">{main.map(link)}</nav>

        <div className="mb-2 mt-7 flex items-center justify-between pr-1.5">
          <Link href="/projects" className={`${head} hover:text-ink`}>Project</Link>
          {mgr && <Link href="/projects" aria-label="Tambah project" className="flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Icon name="plus" className="h-4 w-4" /></Link>}
        </div>
        <nav aria-label="Project" className="flex flex-col gap-0.5">
          {projects.map((pr) => (
            <Link key={pr.id} href={pr.href} className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-[15px] text-muted transition-colors hover:bg-sunken hover:text-ink">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: pr.color }} /><span className="truncate">{pr.name}</span>
              <span className="ml-auto text-sm">{pr.count}</span>
            </Link>))}
          {!projects.length && <p className="px-3.5 py-1 text-sm text-muted">Belum ada project.</p>}
        </nav>

        <p className={`${head} mb-2 mt-7`}>Workspace</p>
        <nav aria-label="Workspace" className="flex flex-col gap-1">{ws.map(link)}</nav>

        <div className="mt-auto flex items-center gap-3 pt-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-sm font-bold text-primary">{initials}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{userName}</p><p className="text-xs text-muted">{roleLabel}</p></div>
          {signOut}
        </div>
      </aside>

      <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {mobile.map((i) => (
          <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}
            className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] transition-colors ${on(i.href) ? 'font-semibold text-primary' : 'text-muted'}`}>
            <Icon name={i.icon} className="h-5 w-5" />{i.label}
            {!!i.badge && <span className="absolute right-[28%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[9px] font-semibold text-white">{i.badge}</span>}
          </Link>))}
      </nav>
    </>
  );
}
