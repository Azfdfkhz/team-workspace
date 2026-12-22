'use server';
// Aksi pencatatan waktu (Calm Productivity). Semua aturan (hanya PIC, satu timer per orang, status tugas) dijaga di database — migration 0011.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { syncTaskToSheet } from '@/lib/documents/task-sync';
import { inputToIso } from '@/lib/datetime';
import { DURASI_BLOK, sisaBlok, type JenisBlok } from '@/lib/waktu';
import { sesiTerakhir } from '@/lib/waktu-data';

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

/** Memulai satu blok (halaman Fokus): fokus 25 menit (atau sisa setelah jeda), istirahat 5, istirahat panjang 15. Sesi yang sedang berjalan ditutup lebih dulu. */
export async function mulaiSesi(taskId: string, back: string, jenis: JenisBlok) {
  const { sb } = await requireMember();
  if (jenis === 'focus') {
    const terakhir = await sesiTerakhir(sb);
    const { data: sebelum } = await sb.from('tasks').select('status').eq('id', taskId).maybeSingle();
    const { error } = await sb.rpc('time_start', { p_task: taskId });
    if (error) return selesai(back, error.message);
    await sb.rpc('time_set_plan', { p_seconds: sisaBlok(terakhir, taskId) ?? DURASI_BLOK.focus });   // gagal menyimpan lama blok tidak menghalangi timer
    if (sebelum && sebelum.status !== 'in_progress') await syncTaskToSheet(sb, taskId, ['status']);
    return selesai(back);
  }
  selesai(back, (await sb.rpc('time_break_on', { p_task: taskId, p_seconds: DURASI_BLOK[jenis] })).error?.message);
}
/** "Selesaikan tugas": hentikan timer lalu buka tugasnya (di sana tugas dikirim ke review). */
export async function selesaikanTugas(taskId: string) {
  const { sb } = await requireMember();
  const { error } = await sb.rpc('time_stop');
  for (const p of HALAMAN) revalidatePath(p);
  if (error) redirect(`/focus?error=${encodeURIComponent(error.message)}`);
  if (/^[0-9a-f-]{36}$/i.test(taskId)) redirect(`/tasks/${taskId}`);
  redirect('/focus');
}

export type Hasil = { ok?: boolean; error?: string };
/** Catatan sesi (Fokus & Riwayat Waktu). Kosong = hapus catatan. */
export async function simpanCatatan(id: string, note: string): Promise<Hasil> {
  const { sb } = await requireMember();
  const { error } = await sb.rpc('time_set_note', { p_id: id, p_note: String(note ?? '').slice(0, 2000) });
  if (error) return { error: error.message };
  for (const p of ['/focus', '/time']) revalidatePath(p);
  return { ok: true };
}
/** Centang daftar periksa dari halaman Fokus. */
export async function ubahCek(itemId: string, value: boolean): Promise<Hasil> {
  const { sb } = await requireMember();
  const { error } = await sb.from('task_checklist_items').update({ done: value === true }).eq('id', itemId);
  if (error) return { error: error.message };
  revalidatePath('/focus');
  return { ok: true };
}

/** Membaca field form catatan manual (tanggal + jam dalam WIB). */
function bacaManual(fd: FormData): { task: string; mulai: string; akhir: string; note: string } | string {
  const task = String(fd.get('task') ?? ''); const tgl = String(fd.get('tanggal') ?? '');
  const mulai = inputToIso(`${tgl}T${String(fd.get('mulai') ?? '')}`); const akhir = inputToIso(`${tgl}T${String(fd.get('selesai') ?? '')}`);
  if (!/^[0-9a-f-]{36}$/i.test(task)) return 'Pilih tugasnya dulu.';
  if (!mulai || !akhir) return 'Isi tanggal, jam mulai, dan jam selesai.';
  return { task, mulai, akhir, note: String(fd.get('catatan') ?? '') };
}
export async function catatManual(_prev: Hasil, fd: FormData): Promise<Hasil> {
  const { sb } = await requireMember(); const v = bacaManual(fd); if (typeof v === 'string') return { error: v };
  const { error } = await sb.rpc('time_add_manual', { p_task: v.task, p_start: v.mulai, p_end: v.akhir, p_note: v.note });
  if (error) return { error: error.message };
  for (const p of HALAMAN) revalidatePath(p);
  return { ok: true };
}
export async function ubahManual(id: string, _prev: Hasil, fd: FormData): Promise<Hasil> {
  const { sb } = await requireMember(); const v = bacaManual(fd); if (typeof v === 'string') return { error: v };
  const { error } = await sb.rpc('time_update_manual', { p_id: id, p_task: v.task, p_start: v.mulai, p_end: v.akhir, p_note: v.note });
  if (error) return { error: error.message };
  for (const p of HALAMAN) revalidatePath(p);
  return { ok: true };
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
