'use client';
import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import Icon from './Icon';
import Avatar from './Avatar';
import WorkspaceSwitcher, { type WsItem } from './WorkspaceSwitcher';

export type NavProject = { id: string; name: string; count: number; color: string; href: string };
type Props = {
  workspace: string; roleLabel: string; memberCount: number; myCount: number; reviewCount: number; unread: number;
  showAllTasks: boolean; mgr: boolean; workspaces: WsItem[]; canCreateWorkspace: boolean; projects: NavProject[]; userName: string; wsInitials: string; signOut: ReactNode;
};
type Item = { href: string; label: string; icon: string; badge?: number };

export default function Nav({ workspace, roleLabel, memberCount, myCount, reviewCount, unread, showAllTasks, mgr, workspaces, canCreateWorkspace, projects, userName, wsInitials, signOut }: Props) {
  const p = usePathname();
  const on = (h: string) => (h === '/' ? p === '/' : p === h || p.startsWith(`${h}/`));
  const main: Item[] = [
    { href: '/', label: 'Dashboard', icon: 'dashboard' },
    { href: '/my-tasks', label: 'Tugas Saya', icon: 'tasks', badge: myCount },
    ...(showAllTasks ? [{ href: '/tasks', label: 'Semua Tugas', icon: 'board', badge: reviewCount }] : []),
    { href: '/calendar', label: 'Kalender', icon: 'calendar' },
    { href: '/import', label: 'Import Tugas', icon: 'upload' },
    { href: '/documents', label: 'Dokumen', icon: 'file' },
  ];
  // Calm Productivity: pencatatan waktu pribadi (tanpa lencana angka — tidak ada yang perlu "dikejar").
  const fokus: Item[] = [
    { href: '/focus', label: 'Fokus', icon: 'clock' },
    { href: '/time', label: 'Riwayat Waktu', icon: 'history' },
    { href: '/insights', label: 'Insights', icon: 'chart' },
  ];
  const ws: Item[] = [
    ...(mgr ? [{ href: '/team', label: 'Team', icon: 'users' }] : []),
    { href: '/activity', label: 'Aktivitas', icon: 'activity' },
  ];
  // Utilitas (spesifikasi 3.1): Notifikasi + Pengaturan. Pencarian ada di bilah atas (Ctrl/⌘+K).
  const util: Item[] = [
    { href: '/notifications', label: 'Notifikasi', icon: 'bell', badge: unread },
    { href: '/settings', label: 'Pengaturan', icon: 'settings' },
  ];
  const mobile: Item[] = [
    { href: '/', label: 'Home', icon: 'dashboard' }, { href: '/my-tasks', label: 'Tugas', icon: 'tasks', badge: myCount },
    { href: '/documents', label: 'Dokumen', icon: 'file' }, { href: '/calendar', label: 'Kalender', icon: 'calendar' }, { href: '/more', label: 'Lainnya', icon: 'more', badge: unread },
  ];
  const utama = ['/', '/my-tasks', '/documents', '/calendar'];
  const aktifMobile = (h: string) => (h === '/more' ? !utama.some(on) : on(h));
  const link = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}
      className={`relative flex h-[42px] items-center gap-3 rounded px-3.5 text-sm transition-colors ${on(i.href) ? 'bg-primary-soft font-semibold text-ink before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-l before:bg-primary-deep' : 'font-medium text-muted hover:bg-sunken hover:text-ink'}`}>
      <Icon name={i.icon} className="h-5 w-5 shrink-0" />{i.label}
      {!!i.badge && <span className={`ml-auto flex h-5 min-w-6 items-center justify-center rounded-full border border-line px-1.5 text-xs font-semibold text-ink ${on(i.href) ? 'bg-surface' : 'bg-sunken'}`} aria-label={`${i.badge} item`}>{i.badge}</span>}
    </Link>
  );
  const head = 'px-3.5 text-xs font-semibold uppercase leading-none tracking-[.08em] text-muted';

  return (
    <>
      <aside className="fixed bottom-5 left-5 top-5 z-20 hidden w-[264px] flex-col overflow-y-auto rounded-lg border border-line bg-surface p-5 border border-line lg:flex [&>*]:shrink-0">
        <Link href="/" className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-xl font-bold text-on-primary">T</span>
          <span className="font-serif text-2xl font-medium tracking-tight text-ink">Teamspace</span>
        </Link>
        <div className="mb-[26px]">
          <WorkspaceSwitcher items={workspaces} canCreate={canCreateWorkspace} summary={<>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-xs font-bold text-primary-dark">{wsInitials}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-tight text-ink">{workspace}</p><p className="truncate text-xs leading-tight text-muted">{roleLabel} · {memberCount} anggota</p></div></>} />
        </div>
        <p className={`${head} mb-2.5`}>Utama</p>
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">{main.map(link)}</nav>

        <p className={`${head} mb-2.5 mt-5`}>Fokus</p>
        <nav aria-label="Fokus" className="flex flex-col gap-1">{fokus.map(link)}</nav>

        <div className="mb-0 mt-4 flex h-6 items-center justify-between pr-1.5">
          <Link href="/projects" aria-current={p === '/projects' ? 'page' : undefined} className={`${head} hover:text-ink ${p === '/projects' ? '!text-primary-dark' : ''}`}>Project</Link>
          {mgr && <Link href="/projects" aria-label="Tambah project" className="flex h-6 w-6 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Icon name="plus" className="h-4 w-4" /></Link>}
        </div>
        <Link href="/projects/map" className={`rounded px-3.5 py-2 text-sm ${p === '/projects/map' ? 'bg-primary-soft font-semibold text-ink' : 'text-muted hover:bg-sunken hover:text-ink'}`}>Peta Game</Link>
        <Suspense fallback={<ProjectLinks projects={projects} path={p} selected={null} />}><ProjectNav projects={projects} path={p} /></Suspense>

        <p className={`${head} mb-1 mt-5`}>Workspace</p>
        <nav aria-label="Workspace" className="flex flex-col gap-1">{ws.map(link)}</nav>

        <p className={`${head} mb-1 mt-5`}>Utilitas</p>
        <nav aria-label="Utilitas" className="flex flex-col gap-1">{util.map(link)}</nav>

        <div className="relative mt-auto flex items-center gap-3 pt-6">
          <Avatar name={userName} size="lg" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-tight text-ink">{userName}</p><p className="text-xs leading-tight text-muted">{roleLabel}</p></div>
          <details className="group relative">
            <summary aria-label="Menu akun" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-xl text-muted hover:bg-sunken hover:text-ink [&::-webkit-details-marker]:hidden"><Icon name="more" className="h-5 w-5" /></summary>
            <div className="absolute bottom-11 right-0 w-36 rounded-lg border border-line bg-surface p-1.5 shadow-pop">{signOut}</div>
          </details>
        </div>
      </aside>

      <nav aria-label="Navigasi bawah" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {mobile.map((i) => (
          <Link key={i.href} href={i.href} aria-current={aktifMobile(i.href) ? 'page' : undefined}
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2 text-xs transition-colors ${aktifMobile(i.href) ? 'font-semibold text-primary-dark' : 'text-muted hover:text-ink'}`}>
            <Icon name={i.icon} className="h-5 w-5" />{i.label}
            {!!i.badge && <span className="absolute right-[28%] top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-xs font-semibold text-white" aria-label={`${i.badge} perlu perhatian`}>{i.badge}</span>}
          </Link>))}
      </nav>
    </>
  );
}

/** Daftar project di sidebar. Project yang sedang dibuka (lewat ?project=) diberi penanda aktif dan aria-current. */
function ProjectNav({ projects, path }: { projects: NavProject[]; path: string }) {
  const selected = useSearchParams().get('project');
  return <ProjectLinks projects={projects} path={path} selected={selected} />;
}
function ProjectLinks({ projects, path, selected }: { projects: NavProject[]; path: string; selected: string | null }) {
  return (
    <nav aria-label="Project" className="flex flex-col">
      {projects.map((pr) => {
        const diMap = path === `/projects/${pr.id}/map`;
        const aktif = diMap || (path === '/tasks' && selected === pr.id);
        return (
          <div key={pr.id} className="flex items-center gap-1">
          <Link href={pr.href} aria-current={aktif ? 'page' : undefined}
            className={`relative flex h-[39px] min-w-0 flex-1 items-center gap-3 rounded px-3.5 text-sm transition-colors ${aktif ? 'bg-primary-soft font-semibold text-ink before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-l before:bg-primary-deep' : 'text-muted hover:bg-sunken hover:text-ink'}`}>
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: pr.color }} /><span className="truncate">{pr.name}</span>
            <span className="ml-auto text-sm">{pr.count}</span>
          </Link>
          <Link href={`/projects/${pr.id}/map`} aria-label={`Peta ${pr.name}`} className={`rounded px-2 py-1 text-xs ${diMap ? 'font-semibold text-primary-dark' : 'text-muted hover:bg-sunken hover:text-ink'}`}>Peta</Link>
          </div>);
      })}
      {!projects.length && <p className="px-3.5 py-1 text-sm text-muted">Belum ada project.</p>}
    </nav>
  );
}
