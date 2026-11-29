import { randomUUID } from 'crypto';
import { z } from 'zod';
import { ApiError, MAX_FILE, MIME_BY_EXT, extOf, ctx, idParam, json, must, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
const safeName = (n: string) => n.replace(/[^\w.\-]/g, '_').slice(-120);

// Step 1: validate + hand out a signed upload URL (the bytes go straight to Supabase Storage, not through Next.js).
export const POST = route(async (req) => {
  const c = await ctx(req);
  const b = await parseBody(req, z.object({ task_id: z.string().uuid(), file_name: z.string().min(1).max(255), file_size: z.number().int().positive() }));
  const mime = MIME_BY_EXT[extOf(b.file_name)];
  if (!mime) throw new ApiError(422, 'validation', `${b.file_name}: tipe file tidak diizinkan`);
  if (b.file_size > MAX_FILE) throw new ApiError(422, 'validation', `${b.file_name}: melebihi 10 MB`);
  // RLS: task must be visible to this user.
  const t = must(await c.sb.from('tasks').select('id,workspace_id').eq('id', idParam(b.task_id)).maybeSingle()) as any;
  if (!t) throw new ApiError(404, 'not_found', 'Task tidak tersedia.');
  const path = `${t.workspace_id}/${t.id}/${randomUUID()}-${safeName(b.file_name)}`;
  const { data, error } = await c.sb.storage.from('task-files').createSignedUploadUrl(path);
  if (error || !data) throw new ApiError(403, 'forbidden', 'Tidak dapat menyiapkan unggahan.');
  return json({ upload_url: data.signedUrl, path, mime_type: mime, max_size: MAX_FILE });
});
