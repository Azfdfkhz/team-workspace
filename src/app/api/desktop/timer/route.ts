import { ctx, json, route, dbError } from '@/lib/desktop/http';
import { BATAS } from '@/lib/waktu';
import { fokusSelesaiPerTugas } from '@/lib/waktu-data';
export const dynamic = 'force-dynamic';

/** Status timer Focus milik pengguna. Sesi yang basi (idle > 30 menit / > 4 jam tanpa aktivitas) ditutup dulu oleh database. */
export const GET = route(async (req) => {
  const c = await ctx(req);
  const sw = await c.sb.rpc('time_sweep'); if (sw.error) dbError(sw.error);
  const r = await c.sb.from('time_sessions').select('id,task_id,kind,started_at,last_seen_at,confirmed_at,tasks(title)').is('ended_at', null).maybeSingle();
  if (r.error) dbError(r.error);
  const s: any = r.data;
  const taskFocus = s ? (await fokusSelesaiPerTugas(c.sb, [s.task_id])).get(s.task_id) ?? 0 : 0;   // total fokus selesai di tugas ini, sama dengan jam di website
  return json({
    active: s ? { id: s.id, task_id: s.task_id, task_title: (Array.isArray(s.tasks) ? s.tasks[0]?.title : s.tasks?.title) ?? null, kind: s.kind,
      started_at: s.started_at, last_seen_at: s.last_seen_at, confirmed_at: s.confirmed_at, task_focus_seconds: taskFocus } : null,
    // Aturan yang dipakai server — aplikasi desktop cukup mengikuti angka ini.
    rules: { heartbeat_seconds: BATAS.heartbeatMs / 1000, active_window_seconds: BATAS.aktifMs / 1000, idle_close_minutes: BATAS.idleMs / 60_000,
      ask_after_minutes: BATAS.tanyaMs / 60_000, max_unconfirmed_hours: BATAS.limitMs / 3_600_000 },
  });
});
