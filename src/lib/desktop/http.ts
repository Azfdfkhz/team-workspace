import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z, type ZodTypeAny } from 'zod';
import type { Role } from '@/lib/permissions/task-status';

/** Shared plumbing for /api/desktop/*. Auth = Supabase access token (Bearer) + anon key, so RLS/RPCs stay the single source of truth.
 *  The service-role key is never used here. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return json({ error: { code: e.code, message: e.message } }, e.status);
  console.error('[desktop-api]', e instanceof Error ? e.message : 'unknown error');
  return json({ error: { code: 'server', message: 'Terjadi kesalahan pada server.' } }, 500);
}
export const route = <C,>(fn: (req: Request, c: C) => Promise<Response>) => async (req: Request, c: { params: Promise<any> }) => {
  try { return await fn(req, { params: await c?.params } as C); } catch (e) { return errorResponse(e); }
};

export const anonClient = (token?: string) => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
});

export async function ctx(req: Request) {
  const token = /^Bearer (.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) throw new ApiError(401, 'unauthorized', 'Sesi tidak valid. Silakan masuk kembali.');
  const sb = anonClient(token);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'unauthorized', 'Sesi kedaluwarsa. Silakan masuk kembali.');
  // Workspace aktif (mendukung banyak workspace): ditentukan database lewat my_workspaces().
  const wl = await sb.rpc('my_workspaces');
  if (wl.error) throw new ApiError(500, 'server', 'Gagal membaca keanggotaan workspace.');
  const aktif = ((wl.data ?? []) as any[]).find((w) => w.is_active);
  const m = aktif
    ? await sb.from('workspace_members').select('workspace_id, role, workspaces(name)').eq('user_id', data.user.id).eq('status', 'active').eq('workspace_id', aktif.id).maybeSingle()
    : { data: null, error: null } as any;
  if (m.error) throw new ApiError(500, 'server', 'Gagal membaca keanggotaan workspace.');
  if (!m.data) throw new ApiError(403, 'forbidden', 'Akun ini belum menjadi anggota aktif workspace.');
  const row = m.data as any;
  return { sb, user: data.user, token, wsId: row.workspace_id as string, wsName: (Array.isArray(row.workspaces) ? row.workspaces[0]?.name : row.workspaces?.name) as string, role: row.role as Role };
}
export type Ctx = Awaited<ReturnType<typeof ctx>>;
export const isMgr = (r: Role) => r === 'leader' || r === 'management';
export const requireMgr = (c: Ctx) => { if (!isMgr(c.role)) throw new ApiError(403, 'forbidden', 'Hanya Leader dan Management yang dapat melakukan tindakan ini.'); };

export async function parseBody<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown; try { raw = await req.json(); } catch { throw new ApiError(422, 'validation', 'Body JSON tidak valid.'); }
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError(422, 'validation', r.error.issues[0]?.message ?? 'Input tidak valid.');
  return r.data;
}
export function parseQuery<S extends ZodTypeAny>(req: Request, schema: S): z.infer<S> {
  const r = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!r.success) throw new ApiError(422, 'validation', r.error.issues[0]?.message ?? 'Query tidak valid.');
  return r.data;
}
export const uuid = z.string().uuid('ID tidak valid');
export const idParam = (v: string) => { const r = uuid.safeParse(v); if (!r.success) throw new ApiError(404, 'not_found', 'Data tidak ditemukan.'); return r.data; };

/** Translate Postgres/RPC/RLS errors into stable API errors. */
export function dbError(e: { message: string; code?: string }): never {
  const m = e.message ?? '';
  // Urutan penting: pesan konflik/validasi yang spesifik dicek SEBELUM pola izin yang umum,
  // karena "Transition x -> y is not allowed" juga cocok dengan /not allowed/i (bug sebelumnya: salah jadi 403).
  if (/^Transition |cannot be (submitted|changed)|not awaiting review|already|duplicate|unique|sedang tidak dikerjakan|Tidak ada sesi|masih berjalan/i.test(m) || e.code === '23505') throw new ApiError(409, 'conflict', m);
  if (e.code === '42501' || /row-level security|permission denied|^Not allowed|Only the Leader|Members may only|cannot review your own|Hanya PIC|Belum masuk/i.test(m)) throw new ApiError(403, 'forbidden', 'Anda tidak memiliki izin untuk tindakan ini.');
  if (/not found/i.test(m)) throw new ApiError(404, 'not_found', 'Data tidak ditemukan atau tidak dapat diakses.');
  if (/Use submit_for_review|empty|required|too long|Feedback is required|must be|must belong|Assignee/i.test(m) || e.code === '23514' || e.code === '23503') throw new ApiError(422, 'validation', m);
  throw new ApiError(500, 'server', 'Operasi gagal. Coba lagi.');
}
export const must = <T,>(r: { data: T | null; error: { message: string; code?: string } | null }): T => { if (r.error) dbError(r.error); return r.data as T; };

// Same limits as the web submit action (tasks/[taskId]/actions.ts).
export const MAX_FILE = 10 * 1024 * 1024;
export const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  txt: 'text/plain', md: 'text/markdown',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const ACTIVE = ['not_started', 'todo', 'in_progress', 'in_review', 'revision'];
export const extOf = (n: string) => n.split('.').pop()?.toLowerCase() ?? '';
