import { requireMember } from '@/lib/auth/session';
import MyTasksView from '@/components/MyTasksView';
import { bagiTugas, ringkas, tabValid, type Tugas } from '@/lib/tugas';
import { fokusSelesaiPerTugas } from '@/lib/waktu-data';

export default async function MyTasks({ searchParams }: { searchParams: { tab?: string; error?: string } }) {
  const { sb, user } = await requireMember();
  const { data, error } = await sb.from('task_assignees')
    .select('tasks!inner(id,title,status,priority,due_at,archived_at,updated_at,project_id,projects(name),task_checklist_items(done))').eq('user_id', user.id);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);
  const semua: Tugas[] = (data ?? []).map((r: any) => r.tasks).filter((t: any) => t && !t.archived_at).map((t: any) => ({
    id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id, updated_at: t.updated_at,
    project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
    priority: t.priority, cek_total: (t.task_checklist_items ?? []).length, cek_done: (t.task_checklist_items ?? []).filter((c: any) => c.done).length,
  }));
  // Waktu tercatat per tugas (sesi yang sedang berjalan baru masuk setelah dijeda/selesai, supaya angka tidak berubah-ubah di daftar).
  const waktu = await fokusSelesaiPerTugas(sb, semua.map((t) => t.id));
  for (const t of semua) t.waktu = waktu.get(t.id) ?? 0;
  const tab = tabValid(searchParams.tab);
  return <MyTasksView tab={tab} bagian={bagiTugas(semua, tab)} ringkasan={ringkas(semua)} error={searchParams.error} />;
}