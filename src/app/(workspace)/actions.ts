'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
export type SetupState = { error: string };
export async function createWorkspace(_prev: SetupState, fd: FormData): Promise<SetupState> {
  const name = String(fd.get('name') ?? '').trim();
  if (!name) return { error: 'Nama workspace wajib diisi' };
  const { error } = await createClient().rpc('create_workspace', { p_name: name });
  if (error) return { error: error.message };
  redirect('/');
}
export async function signOut() { await createClient().auth.signOut(); redirect('/login'); }
export async function markAllRead() {
  const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
  await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', user!.id).is('read_at', null);
  revalidatePath('/notifications');
}

/** Tombol "Mulai" di daftar tugas: todo/not_started → in_progress. Aturan izin tetap dijaga database (change_task_status). */
export async function mulaiTugas(id: string, kembali: string) {
  const to = /^\/(?!\/)/.test(kembali) ? kembali : '/my-tasks';   // hanya alamat di dalam aplikasi
  const { error } = await createClient().rpc('change_task_status', { p_task: id, p_to: 'in_progress' });
  if (error) redirect(`${to}${to.includes('?') ? '&' : '?'}error=${encodeURIComponent(error.message)}`);
  revalidatePath('/'); revalidatePath('/my-tasks'); revalidatePath('/tasks');
  redirect(to);
}
