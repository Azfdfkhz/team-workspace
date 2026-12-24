import { z } from 'zod';
import { ApiError, ctx, json, must, parseBody, route } from '@/lib/desktop/http';
import { unseal } from '@/lib/google/seal';
import { createAdminClient } from '@/lib/supabase/admin';
export const dynamic = 'force-dynamic';

// Langkah akhir upload Drive: tukar "bukti upload" bersegel dengan lampiran + versi (source_type google_drive), sama dengan Submit di website.
// Bentuk respons sama dengan /api/desktop/uploads/complete, jadi alur Kirim untuk review di desktop tidak berubah.
export const POST = route(async (req) => {
  const c = await ctx(req);
  const b = await parseBody(req, z.object({ task_id: z.string().uuid(), receipt: z.string().min(10).max(4000) }));
  const r = unseal(b.receipt, 'receipt');
  if (!r || r.uid !== c.user.id || r.tid !== b.task_id) throw new ApiError(422, 'validation', 'Bukti upload tidak valid atau sudah kedaluwarsa. Ulangi upload file.');
  const fid = String(r.fid);
  const dupe = await c.sb.from('attachment_versions').select('id').eq('provider_file_id', fid).limit(1);
  if (dupe.data?.length) return json({ version_id: dupe.data[0].id, file_name: String(r.n) }, 200);   // bukti yang sama dikirim dua kali: pakai yang sudah ada
  const a = must(await c.sb.from('task_attachments').insert({ workspace_id: c.wsId, task_id: b.task_id, uploaded_by: c.user.id, source_type: 'google_drive' }).select('id').single()) as any;
  // Ditulis server: RLS menolak ID file Drive dari pengguna. Hak sudah dicek lewat insert lampiran di atas + bukti upload.
  const v = must(await createAdminClient().from('attachment_versions').insert({
    workspace_id: c.wsId, attachment_id: a.id, version_number: 1, created_by: c.user.id,
    provider_file_id: fid, file_name: String(r.n), mime_type: String(r.m), file_size: Number(r.s),
  }).select('id').single()) as any;
  return json({ version_id: v.id, file_name: String(r.n) }, 201);
});
