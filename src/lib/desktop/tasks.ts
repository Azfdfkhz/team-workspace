import { ACTIVE } from './http';
const one = (x: any) => (Array.isArray(x) ? x[0] : x);
export const summarize = (t: any) => {
  const cek: { done: boolean }[] = t.task_checklist_items ?? [];
  return {
    id: t.id, title: t.title, status: t.status, priority: t.priority, due_at: t.due_at ?? null,
    overdue: !!t.due_at && new Date(t.due_at).getTime() < Date.now() && ACTIVE.includes(t.status),
    project: one(t.projects) ? { id: one(t.projects).id, name: one(t.projects).name } : null,
    assignees: (t.task_assignees ?? []).map((a: any) => ({ user_id: a.user_id, display_name: one(a.profiles)?.display_name ?? '' })),
    progress: cek.length ? { done: cek.filter((c) => c.done).length, total: cek.length } : null,
    updated_at: t.updated_at ?? null,
  };
};
export const TASK_SELECT = 'id,title,status,priority,due_at,updated_at,project_id,projects(id,name),task_assignees(user_id,profiles!user_id(display_name)),task_checklist_items(done)';
