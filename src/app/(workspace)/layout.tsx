import { Suspense } from 'react';
import { getCtx, getProfile, isMgr, perm, roleLabel as labelRole } from '@/lib/auth/session';
import PindahInfo from '@/components/PindahInfo';
import { signOut, tandaiTutorialSelesai } from './actions';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import { colorFor, initials as ini } from '@/lib/activity';
import { MEMBER_LIHAT_SEMUA_TUGAS } from '@/lib/fitur';
import Nav from '@/components/Nav';
import SetupForm from '@/components/SetupForm';
import Tutorial from '@/components/Tutorial';
import UndanganMasuk from '@/components/UndanganMasuk';
import TimerGuard from '@/components/waktu/TimerGuard';
import ThemeProvider from '@/components/ThemeProvider';
import ThemeBoot from '@/components/ThemeBoot';
import { loadPrefs } from '@/lib/theme/server';
import { simpanTampilan } from './settings/appearance-actions';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { member, sb, user, workspaces } = await getCtx();
  const prefs = await loadPrefs(sb, user.id);
  const themed = (node: React.ReactNode) => (<ThemeProvider initial={prefs} persist={simpanTampilan}><ThemeBoot prefs={prefs} />{node}</ThemeProvider>);

  if (!member) {
    return themed(
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6 py-10">
        <div>
          <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-on-primary">T</span>
          <h1 className="text-2xl font-semibold tracking-tight">Buat workspace</h1>
          <p className="mt-2 text-sm leading-6 text-muted">Anda belum bergabung dengan workspace. Buat ruang kerja baru atau buka tautan undangan.</p>
        </div>
        <UndanganMasuk />
        <SetupForm />
        <div className="space-y-3 border-t border-line pt-5 text-sm text-muted">
          <p>Punya undangan? Buka tautan undangan dari Leader workspace Anda. Salah akun? Keluar lalu masuk dengan akun lain.</p>
          <form action={signOut}><button className="btn w-full">Keluar</button></form>
        </div>
      </main>
    );
  }

  const mgr = isMgr(member.role as string);
  const open = (t: any) => t && !t.archived_at && !['completed', 'cancelled'].includes(t.status);
  // Semua pertanyaan ke Supabase berjalan bersamaan.
  const [{ name }, unreadQ, myQ, memQ, projQ, reviewQ, timerQ] = await Promise.all([
    getProfile(),
    sb.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null),
    sb.from('task_assignees').select('tasks!inner(id)', { count: 'exact', head: true }).eq('user_id', user.id).is('tasks.archived_at', null).not('tasks.status', 'in', '(completed,cancelled)'),
    sb.from('workspace_members').select('user_id', { count: 'exact', head: true }).eq('status', 'active').eq('workspace_id', member.workspace_id),
    sb.from('projects').select('id,name,tasks(status,archived_at)').eq('status', 'active').order('name').limit(8),
        // Lencana "Semua Tugas" = jumlah tugas yang menunggu review. Untuk Member, database (RLS) otomatis membatasinya ke tugas miliknya.
    sb.from('tasks').select('id', { count: 'exact', head: true }).eq('status', 'in_review').is('archived_at', null),
    // Timer Focus yang sedang berjalan (bila ada) -> TimerGuard: heartbeat + pertanyaan "Masih mengerjakan?" (0013)
    sb.from('time_sessions').select('id,kind,confirmed_at,tasks(title)').is('ended_at', null).maybeSingle(),
  ]);
  const timer: any = timerQ.error ? null : timerQ.data;
  const projects = ((projQ.data ?? []) as any[]).map((p) => ({
    id: p.id as string, name: p.name as string, color: colorFor(p.id), count: ((p.tasks ?? []) as any[]).filter(open).length,
    href: mgr ? `/tasks?project=${p.id}` : '/projects',
  }));
  const wsName = (member.workspaces?.name as string | undefined) ?? 'Workspace';
  const signOutBtn = (
    <form action={signOut}><button className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-ink hover:bg-sunken"><Icon name="logout" className="h-4 w-4" />Keluar</button></form>
  );
  return themed(
    <div className="min-h-screen">
      <a href="#konten" className="skip-link">Lewati ke konten</a>
      <Nav workspace={wsName} roleLabel={labelRole(member)} memberCount={memQ.count ?? 0} myCount={myQ.count ?? 0}
        reviewCount={reviewQ.count ?? 0} unread={unreadQ.count ?? 0} showAllTasks={perm(member, 'viewAll') || MEMBER_LIHAT_SEMUA_TUGAS} mgr={mgr}
        workspaces={workspaces} canCreateWorkspace={member.role === 'leader'}
        projects={projects} userName={name} wsInitials={ini(wsName)} signOut={signOutBtn} />
      <main id="konten" tabIndex={-1} className="min-h-screen px-4 pb-28 pt-4 focus:outline-none sm:px-6 lg:ml-[304px] lg:px-0 lg:pb-5 lg:pr-5 lg:pt-5">
        <TopBar unread={unreadQ.count ?? 0} initials={ini(name)} canCreate={perm(member, 'create')} />
        <UndanganMasuk />
        <Suspense><PindahInfo nama={wsName} /></Suspense>
        {children}
        {timer && <TimerGuard key={timer.id} kind={timer.kind} confirmedAt={timer.confirmed_at} judul={(Array.isArray(timer.tasks) ? timer.tasks[0]?.title : timer.tasks?.title) ?? null} />}
      </main>
            {/* Tutorial sorot: otomatis sekali untuk pengguna yang belum melihatnya; dibuka lagi lewat Pengaturan. */}
      <Tutorial peran={mgr ? 'mgr' : 'member'} otomatis={!user.user_metadata?.tutorial_selesai} kunci={user.id} selesai={tandaiTutorialSelesai} />
    </div>
  );
}