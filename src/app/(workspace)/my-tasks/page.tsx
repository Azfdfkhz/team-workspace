import { requireMember } from '@/lib/auth/session';
import MyTasksView from '@/components/MyTasksView';
import { aktif, bagiTugas, tabValid, type Tugas } from '@/lib/tugas';

export default async function MyTasks({ searchParams }: { searchParams: { tab?: string; error?: string } }) {
  const { sb, user } = await requireMember();
  const { data, error } = await sb.from('task_assignees')
    .select('tasks!inner(id,title,status,due_at,archived_at,updated_at,project_id,projects(name))').eq('user_id', user.id);
  if (error) throw new Error(`Gagal membaca tugas: ${error.message}`);
  const semua: Tugas[] = (data ?? []).map((r: any) => r.tasks).filter((t: any) => t && !t.archived_at).map((t: any) => ({
    id: t.id, title: t.title, status: t.status, due_at: t.due_at, project_id: t.project_id, updated_at: t.updated_at,
    project_name: (Array.isArray(t.projects) ? t.projects[0]?.name : t.projects?.name) ?? null,
  }));
  const tab = tabValid(searchParams.tab);
  return <MyTasksView tab={tab} bagian={bagiTugas(semua, tab)} aktifCount={semua.filter(aktif).length} error={searchParams.error} />;
}