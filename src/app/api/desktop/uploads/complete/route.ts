import { z } from 'zod';
import { ApiError, MAX_FILE, MIME_BY_EXT, extOf, ctx, json, must, parseBody, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';

// Step 2: verify the object really exists in Storage, then record attachment + immutable version.
export const POST = route(async (req) => {
  const c = await ctx(req);
  const b = await parseBody(req, z.object({ task_id: z.string().uuid(), path: z.string().min(10).max(400), file_name: z.string().min(1).max(255), file_size: z.number().int().positive() }));
  const mime = MIME_BY_EXT[extOf(b.file_name)];
  if (!mime) throw new ApiError(422, 'validation', 'Tipe file tidak diizinkan');
  const parts = b.path.split('/');
  if (parts.length !== 3 || parts[0] !== c.wsId || parts[1] !== b.task_id || parts[2].includes('..')) throw new ApiError(422, 'validation', 'Path unggahan tidak valid.');
  const found = await c.sb.storage.from('task-files').list(`${parts[0]}/${parts[1]}`, { search: parts[2], limit: 5 });
  const obj: any = found.data?.find((o) => o.name === parts[2]);
  if (!obj) throw new ApiError(409, 'conflict', 'File belum terunggah. Coba kirim ulang.');
  const size = Number(obj.metadata?.size ?? b.file_size);
  if (size > MAX_FILE) { await c.sb.storage.from('task-files').remove([b.path]); throw new ApiError(422, 'validation', 'File melebihi 10 MB'); }
  const a = must(await c.sb.from('task_attachments').insert({ workspace_id: c.wsId, task_id: b.task_id, uploaded_by: c.user.id, source_type: 'supabase' }).select('id').single()) as any;
  const v = must(await c.sb.from('attachment_versions').insert({ workspace_id: c.wsId, attachment_id: a.id, version_number: 1, created_by: c.user.id,
    storage_path: b.path, file_name: b.file_name, mime_type: mime, file_size: size }).select('id').single()) as any;
  return json({ version_id: v.id, file_name: b.file_name }, 201);
});
