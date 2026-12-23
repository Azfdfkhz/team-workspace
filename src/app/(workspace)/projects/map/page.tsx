import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';

export default async function GameMap() {
  const { sb, member } = await requireMember();
  const { data, error } = await sb.from('projects').select('id,name,tasks(id,title,status,due_at,archived_at)').eq('workspace_id', member.workspace_id).eq('status', 'active').order('name');
  if (error) throw new Error(`Gagal memuat Peta Game: ${error.message}`);
  const projects = ((data ?? []) as any[]).map((p) => {
    const tasks = (p.tasks ?? []).filter((t: any) => !t.archived_at && t.status !== 'cancelled');
    return { ...p, tasks, done: tasks.filter((t: any) => t.status === 'completed').length, late: tasks.filter((t: any) => t.status !== 'completed' && t.due_at && new Date(t.due_at) < new Date()).length };
  });
  const total = projects.reduce((n, p) => n + p.tasks.length, 0), done = projects.reduce((n, p) => n + p.done, 0);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : 'belum ada tugas');
  return (
    <>
      <h1 className="mb-4 font-display text-4xl text-ink">Peta Game</h1>
      <div className="rounded-2xl bg-primary-deep p-5 text-on-primary">
        <p className="font-display text-2xl">{member.workspaces?.name ?? 'Game'}</p>
        <p className="text-sm">{done} dari {total} tugas selesai, {pct(done, total)}</p>
      </div>
      {!projects.length && <p className="mt-4 text-sm text-muted">Belum ada project. <Link href="/projects" className="underline">Buat project</Link></p>}
      <ul className="ml-5 border-l-2 border-line-strong pt-4">
        {projects.map((p) => (
          <li key={p.id} className="relative mb-4 pl-6 before:absolute before:left-0 before:top-8 before:w-6 before:border-t-2 before:border-line-strong">
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h2 className="font-display text-xl text-ink">{p.name}</h2>
                  <p className="text-sm text-muted">{p.done} dari {p.tasks.length} tugas selesai, {pct(p.done, p.tasks.length)}{p.late > 0 && <span className="text-bad">. {p.late} terlambat</span>}</p></div>
                <Link href={`/projects/${p.id}/map`} className="btn btn-sm">Buka peta project</Link>
              </div>
              <div className="my-3 h-1.5 overflow-hidden rounded-full bg-sunken"><div className="h-full bg-primary-deep" style={{ width: p.tasks.length ? `${(p.done / p.tasks.length) * 100}%` : 0 }} /></div>
              <details>
                <summary className="cursor-pointer text-sm font-medium">Lihat tugas</summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {p.tasks.map((t: any) => <Link key={t.id} href={`/tasks/${t.id}`} className={`rounded-xl border border-line p-3 text-sm ${t.status === 'completed' ? 'bg-sunken text-muted' : 'bg-surface text-ink'}`}>
                    {t.status === 'completed' && '✓ '}{t.title}</Link>)}
                </div>
              </details>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
