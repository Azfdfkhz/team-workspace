import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCtx, perm } from '@/lib/auth/session';
import { aiEnabled, draftTasks } from '@/lib/ai/provider';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  if (!aiEnabled()) return fail('AI belum diaktifkan.', 503);
  const { member, sb } = await getCtx();
  if (!member || !perm(member, 'create')) return fail('Anda tidak punya izin membuat tugas.', 403);
  const body = z.object({ text: z.string().trim().min(10).max(20000) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('Teks harus 10 sampai 20.000 karakter.', 422);
  const ws = await sb.from('workspaces').select('timezone').eq('id', member.workspace_id).maybeSingle();
  try { return NextResponse.json(await draftTasks(body.data.text, ws.data?.timezone || 'Asia/Jakarta')); }
  catch (e) { console.error('[ai-draft]', e instanceof Error ? e.name : 'unknown'); return fail('AI gagal memproses. Coba lagi.', 502); }
}
