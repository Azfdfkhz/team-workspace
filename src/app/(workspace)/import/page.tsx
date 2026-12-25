import { getCtx, perm } from '@/lib/auth/session';
import ImportForm from './ImportForm';

export default async function ImportPage() {
  const { member, sb } = await getCtx();
  if (!member || !perm(member, 'create')) return <p>Anda tidak punya izin membuat tugas.</p>;
  const { data } = await sb.from('projects').select('id,name').eq('status', 'active').eq('workspace_id', member.workspace_id).order('name');
  return <ImportForm projects={(data ?? []) as { id: string; name: string }[]} />;
}
