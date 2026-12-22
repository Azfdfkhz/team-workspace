import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

async function terima(fd: FormData) {
  'use server';
  const { error } = await createClient().rpc('accept_invitation_by_id', { p_id: String(fd.get('id')) });
  if (error) redirect(`/?error=${encodeURIComponent(error.message)}`);
  redirect('/');
}

/** Undangan workspace yang menunggu untuk email pengguna yang sedang masuk. */
export default async function UndanganMasuk() {
  const { data } = await createClient().rpc('my_invitations');
  const list = (data ?? []) as { id: string; workspace_name: string; role_name: string | null }[];
  if (!list.length) return null;
  return (
    <section aria-label="Undangan workspace" className="my-4 space-y-2">
      {list.map((u) => (
        <form key={u.id} action={terima} className="card flex flex-wrap items-center justify-between gap-3">
          <input type="hidden" name="id" value={u.id} />
          <p className="text-sm text-ink">Kamu diundang ke <strong>{u.workspace_name}</strong>{u.role_name ? ` sebagai ${u.role_name}` : ''}</p>
          <button className="btn btn-primary">Terima undangan</button>
        </form>))}
    </section>
  );
}
