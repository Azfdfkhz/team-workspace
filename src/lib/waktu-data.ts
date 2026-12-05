// Pengambilan data waktu dari Supabase (server). Yang terbaca otomatis hanya milik pengguna sendiri (RLS pada time_sessions).
import type { SupabaseClient } from '@supabase/supabase-js';
import { arr } from '@/components/ui';
import type { Sesi } from './waktu';

const KOLOM = 'id,task_id,kind,started_at,ended_at,end_reason,tasks(title,projects(name))';
const PERTAMA = <T,>(x: T | T[] | null | undefined): T | undefined => arr<T>(x)[0];

export function keSesi(r: any): Sesi {
  const t = PERTAMA<any>(r.tasks); const p = PERTAMA<any>(t?.projects);
  return { id: r.id, task_id: r.task_id, kind: r.kind, started_at: r.started_at, ended_at: r.ended_at, end_reason: r.end_reason, task_title: t?.title ?? null, project_name: p?.name ?? null };
}

/** Sesi yang dimulai pada [dariIso, sampaiIso), terbaru dulu. Dibatasi 1000 baris (batas bawaan PostgREST). */
export async function sesiRentang(sb: SupabaseClient, dariIso: string, sampaiIso: string): Promise<Sesi[]> {
  const { data, error } = await sb.from('time_sessions').select(KOLOM).gte('started_at', dariIso).lt('started_at', sampaiIso).order('started_at', { ascending: false }).limit(1000);
  if (error) throw new Error(`Gagal membaca riwayat waktu: ${error.message}`);
  return (data ?? []).map(keSesi);
}
export async function sesiUntukTugas(sb: SupabaseClient, taskId: string, batas = 30): Promise<Sesi[]> {
  const { data, error } = await sb.from('time_sessions').select(KOLOM).eq('task_id', taskId).order('started_at', { ascending: false }).limit(batas);
  if (error) throw new Error(`Gagal membaca waktu tugas: ${error.message}`);
  return (data ?? []).map(keSesi);
}
/** Sesi yang sedang berjalan (maksimal satu, dijamin index unik di database). */
export async function sesiTerbuka(sb: SupabaseClient): Promise<Sesi | null> {
  try { await sb.rpc('time_sweep'); } catch { /* pembersihan sesi basi hanya pelengkap */ }   // sesi idle/terlalu lama ditutup dulu (0013)
  const { data, error } = await sb.from('time_sessions').select(KOLOM).is('ended_at', null).maybeSingle();
  if (error) throw new Error(`Gagal membaca timer: ${error.message}`);
  return data ? keSesi(data) : null;
}
export async function sesiTerakhir(sb: SupabaseClient): Promise<Sesi | null> {
  const { data } = await sb.from('time_sessions').select(KOLOM).not('ended_at', 'is', null).order('started_at', { ascending: false }).limit(1);
  return data?.[0] ? keSesi(data[0]) : null;
}
/** Total detik fokus yang SUDAH selesai pada kumpulan tugas (sesi berjalan tidak ikut; jam hidup yang menambahkannya). */
export async function fokusSelesaiPerTugas(sb: SupabaseClient, taskIds: string[]): Promise<Map<string, number>> {
  const m = new Map<string, number>(); if (!taskIds.length) return m;
  const { data } = await sb.from('time_sessions').select('task_id,started_at,ended_at').eq('kind', 'focus').not('ended_at', 'is', null).in('task_id', taskIds).limit(1000);
  for (const r of (data ?? []) as any[]) m.set(r.task_id, (m.get(r.task_id) ?? 0) + Math.max(0, Math.floor((Date.parse(r.ended_at) - Date.parse(r.started_at)) / 1000)));
  return m;
}

export type Kandidat = { id: string; judul: string; project: string | null };
export type TimerState = {
  tugas: Kandidat | null;                                     // tugas yang ditampilkan di kartu (yang berjalan, yang dijeda, atau saran)
  aktif: { kind: 'focus' | 'break'; started_at: string } | null;
  fokusTotal: number;                                         // detik fokus selesai pada tugas itu
  dijeda: boolean;
};
/** Status kartu timer. `kandidat` = tugas milik pengguna yang bisa dikerjakan, urut dari yang paling pantas disarankan. */
export async function ambilTimer(sb: SupabaseClient, kandidat: Kandidat[]): Promise<TimerState> {
  const terbuka = await sesiTerbuka(sb);
  let tugas: Kandidat | null = null; let dijeda = false;
  if (terbuka) tugas = { id: terbuka.task_id, judul: terbuka.task_title ?? 'Tugas', project: terbuka.project_name ?? null };
  else {
    const t = await sesiTerakhir(sb);
    const k = t && ['pause', 'break'].includes(t.end_reason ?? '') ? kandidat.find((x) => x.id === t.task_id) : undefined;
    if (k) { tugas = k; dijeda = true; } else tugas = kandidat[0] ?? null;
  }
  const fokusTotal = tugas ? (await fokusSelesaiPerTugas(sb, [tugas.id])).get(tugas.id) ?? 0 : 0;
  return { tugas, aktif: terbuka ? { kind: terbuka.kind, started_at: terbuka.started_at } : null, fokusTotal, dijeda };
}
