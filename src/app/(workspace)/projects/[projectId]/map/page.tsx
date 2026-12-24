import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember, perm } from '@/lib/auth/session';
import ProjectMap from '@/components/project-map/ProjectMap';

export default async function Page(props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  const { sb, member, user } = await requireMember();
  const id = params.projectId, ws = member.workspace_id;
  const { data: project } = await sb.from('projects').select('id,name,workspace_id').eq('id', id).eq('workspace_id', ws).maybeSingle();
  if (!project) notFound();
  const [t, n, e, m, mt, w] = await Promise.all([
    sb.from('tasks').select('id,title,status,due_at,task_assignees(user_id)').eq('project_id', id),
    sb.from('project_map_nodes').select('*').eq('project_id', id),
    sb.from('project_map_edges').select('*').eq('project_id', id),
    sb.from('project_milestones').select('id,name,target_at').eq('project_id', id).order('target_at'),
    sb.from('milestone_tasks').select('task_id,milestone_id').eq('workspace_id', ws),
    sb.from('workspace_members').select('user_id').eq('workspace_id', ws).eq('status', 'active'),
  ]);
  const err = t.error || n.error || e.error || m.error;
  if (err) throw new Error(`Gagal memuat peta: ${err.message}`);
  const { data: people } = await sb.from('profiles').select('id,display_name').in('id', (w.data ?? []).map((x) => x.user_id));
  return (
    <>
      <p className="text-sm text-muted"><Link href="/projects">Project</Link> / {project.name}</p>
      <h1 className="mb-4 font-display text-4xl text-ink">Peta Project</h1>
      <ProjectMap project={project} tasks={(t.data ?? []) as any} nodes={n.data ?? []} edges={e.data ?? []}
        milestones={m.data ?? []} links={mt.data ?? []} people={people ?? []} canEdit={perm(member, 'create')} me={user.id} />
    </>
  );
}
