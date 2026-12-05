'use server';
// Aksi pencatatan waktu (Calm Productivity). Semua aturan (hanya PIC, satu timer per orang, status tugas) dijaga di database — migration 0011.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { syncTaskToSheet } from '@/lib/documents/task-sync';

/** Hanya halaman ini yang boleh menjadi tujuan kembali (mencegah open-redirect lewat field tersembunyi). */
const HALAMAN = ['/', '/focus', '/my-tasks', '/time', '/insights'];
const tujuanValid = (back: string): string => (HALAMAN.includes(back) || /^\/tasks\/[0-9a-f-]{36}$/i.test(back) ? back : '/focus');

function selesai(back: string, error?: string): void {
  const to = tujuanValid(back);
  for (const p of HALAMAN) revalidatePath(p);
  if (to.startsWith('/tasks/')) revalidatePath(to);
  if (error) redirect(`${to}?error=${encodeURIComponent(error)}`);
}

/** Mulai atau lanjutkan fokus pada satu tugas (sekaligus menghentikan timer di tugas lain). */
export async function mulaiFokus(taskId: string, back: string) {
  const { sb } = await requireMember();
  const { data: sebelum } = await sb.from('tasks').select('status').eq('id', taskId).maybeSingle();
  const { error } = await sb.rpc('time_start', { p_task: taskId });
  if (!error && sebelum && sebelum.status !== 'in_progress') await syncTaskToSheet(sb, taskId, ['status']);   // status ikut jadi Dikerjakan; kegagalan Sheets tidak menghalangi timer
  selesai(back, error?.message);
}
export async function mulaiIstirahat(back: string) {
  const { sb } = await requireMember(); selesai(back, (await sb.rpc('time_break')).error?.message);
}
export async function jedaTimer(back: string) {
  const { sb } = await requireMember(); selesai(back, (await sb.rpc('time_pause')).error?.message);
}
export async function selesaiTimer(back: string) {
  const { sb } = await requireMember(); selesai(back, (await sb.rpc('time_stop')).error?.message);
}
export async function hapusSesi(id: string, back: string) {
  const { sb } = await requireMember(); selesai(back, (await sb.rpc('time_delete_session', { p_id: id })).error?.message);
}

/** Sinyal "masih hidup" dari tab yang terbuka (tiap ~1 menit). active = pengguna benar-benar aktif. open=false: sesi sudah ditutup otomatis. */
export async function heartbeatTimer(active: boolean): Promise<{ open: boolean }> {
  const { data, error } = await createClient().rpc('time_heartbeat', { p_active: active === true });
  return { open: !error && data === true };
}
/** "Jeda sejak jam ...": tutup sesi berjalan pada waktu terakhir pengguna terkonfirmasi aktif. */
export async function jedaSejak(iso: string): Promise<{ ok: boolean }> {
  const t = Date.parse(iso); if (!Number.isFinite(t)) return { ok: false };
  const { error } = await createClient().rpc('time_pause_at', { p_at: new Date(t).toISOString() });
  if (!error) for (const p of HALAMAN) revalidatePath(p);
  return { ok: !error };
}
