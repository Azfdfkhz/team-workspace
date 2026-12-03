import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember, isMgr } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { PageHeader, Empty, ErrorBanner } from '@/components/ui';
import PendingButton from '@/components/PendingButton';
async function add(fd: FormData) {
  'use server';
  const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: m, error: me } = await sb.from('workspace_members').select('workspace_id').eq('user_id', user.id).eq('status', 'active').maybeSingle();
  if (me || !m) redirect(`/projects?error=${encodeURIComponent('Gagal membaca keanggotaan workspace.')}`);
  const name = String(fd.get('name') ?? '').trim();
  if (!name) redirect(`/projects?error=${encodeURIComponent('Nama project wajib diisi.')}`);
  if (name.length > 120) redirect(`/projects?error=${encodeURIComponent('Nama project maksimal 120 karakter.')}`);
  const { error } = await sb.from('projects').insert({ workspace_id: m.workspace_id, name, description: String(fd.get('description') ?? '').trim() || null, created_by: user.id });
  if (error) redirect(`/projects?error=${encodeURIComponent(error.code === '42501' ? 'Anda tidak memiliki izin untuk membuat project.' : 'Project gagal disimpan. Coba lagi.')}`);
  revalidatePath('/projects');
}
export default async function Projects({ searchParams }: { searchParams: { error?: string } }) {
  const { sb, member } = await requireMember();
  const { data } = await sb.from('projects').select('id,name,description,tasks(status)').order('name');
  return (
    <>
      <PageHeader title="Projects" />
      <ErrorBanner msg={searchParams.error} />
      {isMgr(member.role) && <form action={add} className="card mb-4 flex flex-wrap gap-2"><label className="sr-only" htmlFor="name">Nama project</label>
        <input id="name" name="name" required placeholder="Nama project" className="input max-w-xs" /><label className="sr-only" htmlFor="description">Deskripsi</label>
        <input id="description" name="description" placeholder="Deskripsi (opsional)" className="input max-w-sm" /><PendingButton className="btn btn-primary" pendingText="Menyimpan…">Tambah</PendingButton></form>}
      {!data?.length ? <Empty>Belum ada project.</Empty> : <div className="grid gap-3 md:grid-cols-2">{data.map((p: any) => {
        const ts: any[] = p.tasks ?? []; const d = ts.filter((x) => x.status === 'completed').length;
        return <div key={p.id} className="card"><p className="font-medium">{p.name}</p><p className="text-sm text-muted">{p.description}</p>
          <p className="mt-2 text-xs text-muted">{d}/{ts.length} tugas selesai</p></div>; })}</div>}
    </>
  );
}