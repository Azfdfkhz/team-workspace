'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { syncTaskToSheet, warningOf } from '@/lib/documents/task-sync';
import { SEMUA_KUNCI, type KunciNotif } from '@/lib/notif-prefs';
export type SetupState = { error: string };
export async function createWorkspace(_prev: SetupState, fd: FormData): Promise<SetupState> {
  const name = String(fd.get('name') ?? '').trim();
  if (!name) return { error: 'Nama workspace wajib diisi' };
  const { error } = await createClient().rpc('create_workspace', { p_name: name });
  if (error) return { error: error.message };
  redirect('/');
}
/** Pindah workspace aktif (database menyimpannya, jadi semua halaman otomatis memakai workspace yang dipilih). */
export async function switchWorkspace(id: string) {
  const sb = createClient();
  await sb.rpc('time_pause'); // hentikan jam fokus di workspace lama
  const { error } = await sb.rpc('set_active_workspace', { p_ws: id });
  revalidatePath('/', 'layout');
  redirect(error ? `/?error=${encodeURIComponent(error.message)}` : '/?pindah=1');
}
/** Leader membuat workspace tambahan (mis. satu untuk development web, satu untuk tugas real). */
export async function buatWorkspaceBaru(fd: FormData) {
  const name = String(fd.get('name') ?? '').trim();
  if (!name) redirect('/?error=' + encodeURIComponent('Nama workspace wajib diisi'));
  const { error } = await createClient().rpc('create_workspace', { p_name: name });
  revalidatePath('/', 'layout');
  redirect(error ? `/?error=${encodeURIComponent(error.message)}` : '/');
}
export async function signOut() { await createClient().auth.signOut(); redirect('/login'); }
export async function markAllRead() {
  const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
  await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', user!.id).is('read_at', null);
  revalidatePath('/notifications');
}

/** Tombol "Mulai" di daftar tugas: ubah status ke Dikerjakan lewat RPC (hak akses dicek di database). */
export async function mulaiTugas(id: string, kembali: string) {
  const balik = kembali === '/tasks' ? '/tasks' : '/my-tasks';   // hanya dua halaman ini yang boleh jadi tujuan
  const sb = createClient();
  const { error } = await sb.rpc('change_task_status', { p_task: id, p_to: 'in_progress' });
  if (error) redirect(`${balik}?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/my-tasks'); revalidatePath('/tasks'); revalidatePath('/');
  const w = warningOf(await syncTaskToSheet(sb, id, ['status']));   // tugas yang ditautkan ke Spreadsheet: status ikut diperbarui
  if (w) redirect(`${balik}?error=${encodeURIComponent(`Status tersimpan, tetapi Spreadsheet belum diperbarui: ${w}`)}`);
}


/** Menandai tutorial sudah dilihat. Disimpan di data akun pengguna (tanpa tabel baru), jadi ikut ke perangkat lain. */
export async function tandaiTutorialSelesai() {
  const { error } = await createClient().auth.updateUser({ data: { tutorial_selesai: true } });
  return { ok: !error };
}

/** Simpan satu pilihan notifikasi (Pengaturan > Notifikasi). Dipanggil otomatis saat saklar diubah. */
export async function simpanPilihanNotif(kunci: string, nilai: boolean) {
  if (!SEMUA_KUNCI.has(kunci as KunciNotif) || typeof nilai !== 'boolean') return { ok: false };
  const { error } = await createClient().rpc('set_notification_pref', { p_key: kunci, p_value: nilai });
  return { ok: !error };
}
