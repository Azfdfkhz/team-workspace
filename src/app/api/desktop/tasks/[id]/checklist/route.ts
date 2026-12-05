import { z } from 'zod';
import { ctx, dbError, idParam, json, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
// Tambah item checklist (RPC yang sama dengan web; hanya Leader/Management menurut aturan database).
export const POST = route(async (req, { params }: { params: { id: string } }) => {
  const c = await ctx(req); const id = idParam(params.id);
  const b = await parseBody(req, z.object({ title: z.string().trim().min(1, 'Judul checklist kosong').max(300) }));
  const { error } = await c.sb.rpc('add_checklist_item', { p_task: id, p_title: b.title });
  if (error) dbError(error);
  return json({ ok: true }, 201);
});
