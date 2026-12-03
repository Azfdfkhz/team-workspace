import { getCtx, getProfile, isMgr } from '@/lib/auth/session';
import { signOut } from './actions';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import { colorFor, initials as ini } from '@/lib/activity';
import Nav from '@/components/Nav';
import SetupForm from '@/components/SetupForm';

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { member, sb, user } = await getCtx();

  if (!member) {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6 py-10">
        <div>
          <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-on-primary">T</span>
          <h1 className="text-2xl font-semibold tracking-tight">Buat workspace</h1>
          <p className="mt-2 text-sm leading-6 text-muted">Anda belum bergabung dengan workspace. Buat ruang kerja baru atau buka tautan undangan.</p>
        </div>
        <SetupForm />
      </main>
    );
  }

  const mgr = isMgr(member.role as string);
  const ROLE: Record<string, string> = { leader: 'Leader', management: 'Management', member: 'Member' };
  const open = (t: any) => t && !t.archived_at && !['completed', 'cancelled'].includes(t.status);
  // Semua pertanyaan ke Supabase berjalan bersamaan.
  const [{ name }, unreadQ, myQ, memQ, projQ] = await Promise.all([
    getProfile(),
    sb.from('notifications').select('id', { count: 'exact', head: true }).eq('recipient_id', user.id).is('read_at', null),
    sb.from('task_assignees').select('tasks!inner(id)', { count: 'exact', head: true }).eq('user_id', user.id).is('tasks.archived_at', null).not('tasks.status', 'in', '(completed,cancelled)'),
    sb.from('workspace_members').select('user_id', { count: 'exact', head: true }).eq('status', 'active'),
    sb.from('projects').select('id,name,tasks(status,archived_at)').eq('status', 'active').order('name').limit(8),
  ]);
  const projects = ((projQ.data ?? []) as any[]).map((p) => ({
    id: p.id as string, name: p.name as string, color: colorFor(p.id), count: ((p.tasks ?? []) as any[]).filter(open).length,
    href: mgr ? `/tasks?project=${p.id}` : '/projects',
  }));
  const wsName = (member.workspaces?.name as string | undefined) ?? 'Workspace';
  const signOutBtn = (
    <form action={signOut}><button aria-label="Keluar" title="Keluar" className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-sunken hover:text-ink"><Icon name="logout" className="h-5 w-5" /></button></form>
  );
  return (
    <div className="min-h-screen">
      <Nav workspace={wsName} roleLabel={ROLE[member.role as string] ?? 'Member'} memberCount={memQ.count ?? 0} myCount={myQ.count ?? 0} mgr={mgr}
        projects={projects} userName={name} initials={ini(name)} wsInitials={ini(wsName)} signOut={signOutBtn} />
      <main className="mx-auto min-h-screen max-w-[1500px] px-4 pb-28 pt-4 sm:px-6 md:ml-[304px] md:px-6 md:pb-12 md:pt-4">
        <TopBar unread={unreadQ.count ?? 0} initials={ini(name)} />
        {children}
      </main>
    </div>
  );
}
