import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember, isMgr } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { PageHeader, Empty, ErrorBanner } from '@/components/ui';
import PendingButton from '@/components/PendingButton';

const gagal = (msg: string): never => redirect(`/projects?error=${encodeURIComponent(msg)}`);
/** Pesan database -> kalimat yang bisa dipahami pengguna. */
const pesan = (e: { message?: string; code?: string }, aksi: string) =>
  /already exists|projects_ws_name_uniq/i.test(e.message ?? '') ? 'Nama project sudah dipakai. Gunakan nama lain, atau hapus project yang dobel.'
  : /Not allowed|42501/.test(`${e.message} ${e.code}`) ? `Anda tidak memiliki izin untuk ${aksi}.`
  : /required/i.test(e.message ?? '') ? 'Nama project wajib diisi.'
  : /too long/i.test(e.message ?? '') ? 'Nama project maksimal 120 karakter.'
  : /not found/i.test(e.message ?? '') ? 'Project tidak ditemukan (mungkin sudah dihapus).'
  : `Gagal ${aksi}. Coba lagi.`;

async function add(fd: FormData) {
  'use server';
  const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const name = String(fd.get('name') ?? '').trim();
  if (!name) gagal('Nama project wajib diisi.');
  if (name.length > 120) gagal('Nama project maksimal 120 karakter.');
  const { error } = await sb.rpc('create_project', { p_name: name, p_description: String(fd.get('description') ?? '').trim() || null });
  if (error) gagal(pesan(error, 'membuat project'));
  revalidatePath('/projects');
}

async function hapus(id: string, denganTugas: boolean) {
  'use server';
  const sb = createClient();
  const { error } = await sb.rpc('delete_project', { p_project: id, p_with_tasks: denganTugas });
  if (error) gagal(pesan(error, 'menghapus project'));
  revalidatePath('/projects'); revalidatePath('/tasks'); revalidatePath('/');
}

export default async function Projects(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  const { sb, member } = await requireMember();
  const mgr = isMgr(member.role);
  const { data } = await sb.from('projects').select('id,name,description,tasks(status)').order('name');
  // Beri tanda bila ada nama yang kembar (data lama sebelum migration 0007), supaya mudah dihapus.
  const hitung = new Map<string, number>();
  for (const p of (data ?? []) as any[]) { const k = String(p.name).trim().toLowerCase(); hitung.set(k, (hitung.get(k) ?? 0) + 1); }
  return (
    <>
      <PageHeader title="Projects" sub={mgr ? 'Nama project harus unik. Project yang salah bisa dihapus.' : undefined} />
      <ErrorBanner msg={searchParams.error} />
      <a href="/projects/map" className="btn btn-primary mb-4 inline-flex">Buka Peta Game (semua project)</a>
      {mgr && <form action={add} className="card mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[200px] flex-1"><label className="label" htmlFor="name">Nama project *</label><input id="name" name="name" required maxLength={120} placeholder="Contoh: Redesign Website" className="input" /></div>
        <div className="min-w-[220px] flex-[2]"><label className="label" htmlFor="description">Deskripsi (opsional)</label><input id="description" name="description" placeholder="Ringkasan singkat" className="input" /></div>
        <PendingButton className="btn btn-primary" pendingText="Menyimpan…">Tambah project</PendingButton></form>}
      {!data?.length ? <Empty>Belum ada project.</Empty> : <div className="grid gap-3 md:grid-cols-2">{data.map((p: any) => {
        const ts: any[] = p.tasks ?? []; const d = ts.filter((x) => x.status === 'completed').length;
        const kembar = (hitung.get(String(p.name).trim().toLowerCase()) ?? 0) > 1;
        return (
          <div key={p.id} className="card flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><a href={`/projects/${p.id}/map`} className="block truncate font-semibold text-ink underline-offset-2 hover:underline">{p.name}</a>{p.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{p.description}</p>}</div>
              {kembar && <span className="badge shrink-0 bg-warn-soft text-warn">Nama dobel</span>}
            </div>
            <div><div className="h-1.5 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-primary-deep" style={{ width: `${ts.length ? Math.round((d / ts.length) * 100) : 0}%` }} /></div>
              <p className="mt-1.5 text-xs text-muted">{d}/{ts.length} tugas selesai</p></div>
            <a href={`/projects/${p.id}/map`} className="btn btn-primary btn-sm self-start">Buka Peta Project</a>
            {mgr && (
              <details className="border-t border-line pt-3 text-sm">
                <summary className="cursor-pointer text-xs font-medium text-bad">Hapus project…</summary>
                <div className="mt-3 space-y-2 rounded-xl bg-bad-soft p-3">
                  <p className="text-xs text-bad">Hapus “{p.name}”{ts.length ? ` — ada ${ts.length} tugas di dalamnya` : ''}. Tindakan ini tidak bisa dibatalkan.</p>
                  <div className="flex flex-wrap gap-2">
                    <form action={hapus.bind(null, p.id, false)}><PendingButton className="btn btn-danger btn-sm" pendingText="Menghapus…">{ts.length ? 'Hapus project, tugas tetap ada' : 'Ya, hapus project'}</PendingButton></form>
                    {ts.length > 0 && <form action={hapus.bind(null, p.id, true)}><PendingButton className="btn btn-danger btn-sm" pendingText="Menghapus…">Hapus project + semua tugasnya</PendingButton></form>}
                  </div>
                </div>
              </details>)}
          </div>); })}</div>}
    </>
  );
}
