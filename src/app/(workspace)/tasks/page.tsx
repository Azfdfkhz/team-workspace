import { redirect } from 'next/navigation';
import { requireMember, isMgr } from '@/lib/auth/session';
import { STATUS, PRIORITY, arr } from '@/components/ui';
import SemuaTugasView, { type Chip, type Kolom, type KartuTugas, type ProjectChip } from '@/components/SemuaTugasView';
import { KOLOM_DIBATALKAN, MEMBER_LIHAT_SEMUA_TUGAS } from '@/lib/fitur';

type SP = Record<string, string | undefined>;
const SELESAI = '(completed,cancelled)';

export default async function AllTasks({ searchParams: q }: { searchParams: SP }) {
  const { sb, member } = await requireMember();
  if (!isMgr(member.role) && !MEMBER_LIHAT_SEMUA_TUGAS) redirect('/my-tasks');

  const nowIso = new Date().toISOString();
  const tampilDibatalkan = KOLOM_DIBATALKAN || q.status === 'cancelled';
  let query = sb.from('tasks').select(`id,title,status,priority,due_at,project_id,projects(name),task_assignees${q.assignee ? '!inner' : ''}(user_id,profiles!user_id(display_name))`, { count: 'exact' });
  query = q.arsip === '1' ? query.not('archived_at', 'is', null) : query.is('archived_at', null);
  if (q.status) query = query.eq('status', q.status); else if (!tampilDibatalkan) query = query.neq('status', 'cancelled');
  if (q.priority) query = query.eq('priority', q.priority);
  if (q.prio === 'tinggi') query = query.in('priority', ['high', 'urgent']);
  if (q.project) query = query.eq('project_id', q.project);
  if (q.assignee) query = query.eq('task_assignees.user_id', q.assignee);
  if (q.q) query = query.ilike('title', `%${q.q.replace(/[%,]/g, ' ')}%`);
  if (q.due === 'overdue') query = query.lt('due_at', nowIso).not('status', 'in', SELESAI);

  const [{ data, error, count: totalAll }, { data: projects }, { data: members }, telat, review] = await Promise.all([
    query.order('due_at', { ascending: true, nullsFirst: false }).limit(200),
    sb.from('projects').select('id,name').order('name'),
    sb.from('workspace_members').select('user_id,profiles(display_name)').eq('status', 'active').eq('workspace_id', member.workspace_id),
    // Jumlah di chip dihitung dari semua tugas aktif (tidak ikut terpengaruh filter lain).
    sb.from('tasks').select('id', { count: 'exact', head: true }).is('archived_at', null).lt('due_at', nowIso).not('status', 'in', SELESAI),
    sb.from('tasks').select('id', { count: 'exact', head: true }).is('archived_at', null).eq('status', 'in_review'),
  ]);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);

  const tugas: KartuTugas[] = ((data ?? []) as any[]).map((t) => ({
    id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id,
    project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
    pic: arr<any>(t.task_assignees).map((a) => (Array.isArray(a.profiles) ? a.profiles[0]?.display_name : a.profiles?.display_name)).filter(Boolean),
  }));

  // Chip cepat: klik = pasang/lepas satu filter, sisanya dipertahankan. "Semua project" = hapus ketiga chip.
  const href = (ubah: SP) => { const p = new URLSearchParams(Object.entries({ ...q, ...ubah }).filter(([, v]) => v) as [string, string][]); const s = p.toString(); return s ? `/tasks?${s}` : '/tasks'; };
  const onTelat = q.due === 'overdue', onReview = q.status === 'in_review', onPrio = q.prio === 'tinggi';
  const chips: Chip[] = [
    { label: 'Semua project', href: href({ due: undefined, prio: undefined, status: undefined, project: undefined }), active: !onTelat && !onReview && !onPrio && !q.project },
    { label: `Terlambat · ${telat.count ?? 0}`, href: href({ due: onTelat ? undefined : 'overdue' }), active: onTelat },
    { label: `Butuh review · ${review.count ?? 0}`, href: href({ status: onReview ? undefined : 'in_review' }), active: onReview },
    { label: 'Prioritas tinggi', href: href({ prio: onPrio ? undefined : 'tinggi' }), active: onPrio },
  ];

  // Baris filter project: jumlah dihitung dari tugas yang sedang tampil (sesuai filter lain), supaya jelas tugas milik project yang mana.
  const per = new Map<string, number>(); for (const t of tugas) if (t.project_id) per.set(t.project_id, (per.get(t.project_id) ?? 0) + 1);
  const projectChips: ProjectChip[] = (projects ?? []).length ? [
    { id: '', label: 'Semua', count: tugas.length, href: href({ project: undefined }), active: !q.project },
    ...(projects as any[]).map((p) => ({ id: p.id as string, label: p.name as string, count: per.get(p.id) ?? 0, href: href({ project: q.project === p.id ? undefined : p.id }), active: q.project === p.id })),
  ] : [];

  const kolom: Kolom[] = [
    { status: 'todo', statuses: ['not_started', 'todo'] }, { status: 'in_progress', statuses: ['in_progress'] },
    { status: 'in_review', statuses: ['in_review'] }, { status: 'revision', statuses: ['revision'] }, { status: 'completed', statuses: ['completed'] },
    ...(tampilDibatalkan ? [{ status: 'cancelled', statuses: ['cancelled'] }] : []),
  ];
  const view = q.view === 'list' ? 'list' : 'board';

  const panel = (
    <form className="grid grid-cols-2 gap-3 md:grid-cols-3" role="search">
      <div className="col-span-2 md:col-span-3"><label className="label" htmlFor="q">Cari judul</label><input id="q" name="q" defaultValue={q.q} className="input" /></div>
      <div><label className="label" htmlFor="status">Status</label><select id="status" name="status" defaultValue={q.status ?? ''} className="input"><option value="">Semua</option>
        {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
      <div><label className="label" htmlFor="priority">Prioritas</label><select id="priority" name="priority" defaultValue={q.priority ?? ''} className="input"><option value="">Semua</option>
        {Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label className="label" htmlFor="project">Project</label><select id="project" name="project" defaultValue={q.project ?? ''} className="input"><option value="">Semua</option>
        {(projects ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div><label className="label" htmlFor="assignee">PIC</label><select id="assignee" name="assignee" defaultValue={q.assignee ?? ''} className="input"><option value="">Semua</option>
        {(members ?? []).map((m: any) => <option key={m.user_id} value={m.user_id}>{(Array.isArray(m.profiles) ? m.profiles[0] : m.profiles)?.display_name}</option>)}</select></div>
      <div><label className="label" htmlFor="view">Tampilan</label><select id="view" name="view" defaultValue={view} className="input"><option value="board">Papan</option><option value="list">Daftar</option></select></div>
      <label className="col-span-2 flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" name="arsip" value="1" defaultChecked={q.arsip === '1'} />Tampilkan arsip</label>
      <div className="col-span-2 flex gap-2 md:col-span-3"><button className="btn btn-primary">Terapkan</button><a className="btn" href="/tasks">Reset</a></div>
    </form>
  );

  return <SemuaTugasView total={tugas.length} totalAll={totalAll ?? undefined} chips={chips} projects={projectChips} panel={panel} view={view} tugas={tugas} kolom={kolom} error={q.error} notice={q.deleted ? 'Tugas berhasil dihapus.' : undefined} />;
}