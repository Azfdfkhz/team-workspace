import { z } from 'zod';
import { syncTaskToSheet } from '@/lib/documents/task-sync';
import { ApiError, ctx, dbError, json, parseBody, route, uuid } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';

/** POST /api/desktop/timer/{start|break|pause|stop|heartbeat}
 *  start     {task_id}            mulai / lanjut fokus (menghentikan timer lain)
 *  break     {}                   istirahat di tugas yang sama
 *  pause     {at?: ISO}           jeda; `at` = "jeda sejak" (waktu terakhir aktif), dijepit antara mulai sesi dan sekarang
 *  stop      {}                   selesai
 *  heartbeat {active: boolean}    kirim tiap ~60 dtk. active=true bila ada input mouse/keyboard < 5 menit (OS idle time).
 *                                 Respons {open:false} = sesi sudah ditutup server (idle / terlalu lama): segarkan tampilan. */
export const POST = route(async (req, { params }: { params: { action: string } }) => {
  const c = await ctx(req);
  switch (params.action) {
    case 'start': {
      const b = await parseBody(req, z.object({ task_id: uuid }));
      const { data: sebelum } = await c.sb.from('tasks').select('status').eq('id', b.task_id).maybeSingle();
      const { data, error } = await c.sb.rpc('time_start', { p_task: b.task_id }); if (error) dbError(error);
      // Sama dengan website (time/actions.ts mulaiFokus): status ikut jadi Dikerjakan -> baris Spreadsheet diperbarui. Kegagalan Sheets tidak menghalangi timer.
      if (sebelum && (sebelum as any).status !== 'in_progress') { try { await syncTaskToSheet(c.sb, b.task_id, ['status']); } catch { /* hanya pelengkap */ } }
      return json({ ok: true, session_id: data });
    }
    case 'break': { const { error } = await c.sb.rpc('time_break'); if (error) dbError(error); return json({ ok: true }); }
    case 'pause': {
      const b = await parseBody(req, z.object({ at: z.string().datetime({ offset: true }).optional() }));
      const { error } = b.at ? await c.sb.rpc('time_pause_at', { p_at: b.at }) : await c.sb.rpc('time_pause'); if (error) dbError(error);
      return json({ ok: true });
    }
    case 'stop': { const { error } = await c.sb.rpc('time_stop'); if (error) dbError(error); return json({ ok: true }); }
    case 'heartbeat': {
      const b = await parseBody(req, z.object({ active: z.boolean().default(false) }));
      const { data, error } = await c.sb.rpc('time_heartbeat', { p_active: b.active }); if (error) dbError(error);
      return json({ ok: true, open: data === true });
    }
    default: throw new ApiError(404, 'not_found', 'Aksi timer tidak dikenal.');
  }
});
