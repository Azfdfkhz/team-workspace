import { requireMember, perm } from '@/lib/auth/session';
import MyTasksView from '@/components/MyTasksView';
import type { Tugas } from '@/lib/tugas';
import { bebanPekan, cocokTab, hariLengkap, hitungTab, kelompokWaktu, perProject, ringkasanTugasSaya, statusTabValid } from '@/lib/tugas-saya';

export default async function MyTasks(
  props: { searchParams: Promise<{ status?: string; tab?: string; error?: string }> }
) {
  const searchParams = await props.searchParams;
  const { sb, user, member } = await requireMember();
  const { data, error } = await sb.from('task_assignees')
    .select('tasks!inner(id,title,status,priority,due_at,archived_at,updated_at,project_id,projects(name),task_checklist_items(done),task_assignees(user_id,profiles!user_id(display_name)))').eq('user_id', user.id);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);
  const satu = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? undefined;
  const semua: Tugas[] = (data ?? []).map((r: any) => r.tasks).filter((t: any) => t && !t.archived_at).map((t: any) => ({
    id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id, updated_at: t.updated_at,
    project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
    priority: t.priority, cek_total: (t.task_checklist_items ?? []).length, cek_done: (t.task_checklist_items ?? []).filter((c: any) => c.done).length,
    pic: (t.task_assignees ?? []).map((a: any) => satu<any>(a.profiles)?.display_name).filter(Boolean) as string[],
  }));
  const tab = statusTabValid(searchParams.status, searchParams.tab);
  const tampil = semua.filter((t) => cocokTab(t, tab));
  return <MyTasksView tab={tab} jumlahTab={hitungTab(semua)} kelompok={kelompokWaktu(tampil, tab)} beban={bebanPekan(semua)}
    project={perProject(semua)} tanggal={hariLengkap()} ringkasan={ringkasanTugasSaya(semua)} bisaBuat={perm(member, 'create')} error={searchParams.error} />;
}
