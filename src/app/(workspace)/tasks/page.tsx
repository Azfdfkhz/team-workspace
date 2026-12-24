import { redirect } from 'next/navigation';
import { requireMember, isMgr, perm } from '@/lib/auth/session';
import { STATUS, PRIORITY, arr } from '@/components/ui';
import SemuaTugasView, { type Chip, type Kolom, type KartuTugas, type ProjectChip } from '@/components/SemuaTugasView';
import { KOLOM_DIBATALKAN, MEMBER_LIHAT_SEMUA_TUGAS } from '@/lib/fitur';
import { awalPekan, tambahHari, awalWibIso } from '@/lib/kalender';
import { todayKey } from '@/lib/datetime';
import { kapital, terbilang } from '@/lib/tugas-saya';

type SP = Record<string, string | undefined>;
const SELESAI = '(completed,cancelled)';

export default async function AllTasks(props: { searchParams: Promise<SP> }) {
  const q = await props.searchParams;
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
  if (q.due === 'week') {   // minggu ini (Senin–Minggu, WIB), belum selesai
    const senin = awalPekan(todayKey());
    query = query.gte('due_at', awalWibIso(senin)).lt('due_at', awalWibIso(tambahHari(senin, 7))).not('status', 'in', SELESAI);
  }

  const [{ data, error, count: totalAll }, { data: projects }, { data: members }] = await Promise.all([
    query.order('due_at', { ascending: true, nullsFirst: false }).limit(200),
    sb.from('projects').select('id,name').order('name'),
    sb.from('workspace_members').select('user_id,profiles(display_name)').eq('status', 'active').eq('workspace_id', member.workspace_id),
  ]);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);

  const semuaTugas: KartuTugas[] = ((data ?? []) as any[]).map((t) => ({
    id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id,
    project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
    pic: arr<any>(t.task_assignees).map((a) => (Array.isArray(a.profiles) ? a.profiles[0]?.display_name : a.profiles?.display_name)).filter(Boolean),
  }));

  // "Tanpa PIC" disaring setelah data dibaca (relasi PIC tidak bisa difilter "kosong" lewat PostgREST tanpa RPC).
  const tugas = q.pic === 'none' ? semuaTugas.filter((t) => !t.pic.length) : semuaTugas;

  // Chip cepat: klik = pasang/lepas satu filter, sisanya dipertahankan. "Semua project" = hapus ketiga chip.
  const href = (ubah: SP) => { const p = new URLSearchParams(Object.entries({ ...q, ...ubah }).filter(([, v]) => v) as [string, string][]); const s = p.toString(); return s ? `/tasks?${s}` : '/tasks'; };
  const onTelat = q.due === 'overdue', onMinggu = q.due === 'week', onReview = q.status === 'in_review', onTanpaPic = q.pic === 'none', onPrio = q.prio === 'tinggi';
  const chips: Chip[] = [
    { label: 'Semua', href: href({ due: undefined, prio: undefined, status: undefined, project: undefined, pic: undefined }), active: !onTelat && !onMinggu && !onReview && !onTanpaPic && !onPrio && !q.project },
    { label: 'Menunggu review', href: href({ status: onReview ? undefined : 'in_review' }), active: onReview },
    { label: 'Terlambat', href: href({ due: onTelat ? undefined : 'overdue' }), active: onTelat },
    { label: 'Minggu ini', href: href({ due: onMinggu ? undefined : 'week' }), active: onMinggu },
    { label: 'Tanpa PIC', href: href({ pic: onTanpaPic ? undefined : 'none' }), active: onTanpaPic },
  ];

  // Baris filter project: jumlah dihitung dari tugas yang sedang tampil (sesuai filter lain), supaya jelas tugas milik project yang mana.
  const per = new Map<string, number>();for (const t of tugas) if (t.project_id) per.set(t.project_id, (per.get(t.project_id) ?? 0) + 1);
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
  const jmlProject = new Set(tugas.map((t) => t.project_id).filter(Boolean)).size;
  const nReview = tugas.filter((t) => t.status === 'in_review').length;
  const nTelat = tugas.filter((t) => t.due_at && !['completed', 'cancelled'].includes(t.status) && t.due_at < nowIso).length;
  const kalimat = [nReview && `${kapital(terbilang(nReview))} menunggu review`, nTelat && `${nTelat === nReview ? terbilang(nTelat) : (nReview ? terbilang(nTelat) : kapital(terbilang(nTelat)))} terlambat`].filter(Boolean).join(', ');
  const lead = tugas.length ? `${tugas.length} tugas${jmlProject ? ` di ${terbilang(jmlProject)} project` : ''}.${kalimat ? ` ${kalimat}.` : ''}` : 'Belum ada tugas yang cocok dengan filter ini.';
  const eyebrow = `${(member as any).workspaces?.name ?? 'Workspace'} · ${(members ?? []).length} anggota`;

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

  return <SemuaTugasView eyebrow={eyebrow} lead={lead} bisaBuat={perm(member, 'create')} viewHref={{ board: href({ view: undefined }), list: href({ view: 'list' }) }} total={tugas.length} totalAll={totalAll ?? undefined} chips={chips} projects={projectChips} panel={panel} view={view} tugas={tugas} kolom={kolom} error={q.error} notice={q.deleted ? 'Tugas berhasil dihapus.' : undefined} />;
}