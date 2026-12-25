import { NextResponse } from 'next/server';
import { getCtx } from '@/lib/auth/session';
import { applyBody } from '@/lib/ai/schema';
import { aiEnabled } from '@/lib/ai/provider';

export async function POST(req: Request) {
  if (!aiEnabled()) return NextResponse.json({ error: 'AI belum diaktifkan.' }, { status: 503 });
  // Cegah permintaan lintas situs: hanya JSON dari origin sendiri.
  const origin = req.headers.get('origin');
  if (!req.headers.get('content-type')?.startsWith('application/json') || (origin && new URL(origin).host !== req.headers.get('host')))
    return NextResponse.json({ error: 'Permintaan ditolak.' }, { status: 403 });
  const { member, sb } = await getCtx();
  const body = applyBody.safeParse(await req.json().catch(() => null));
  if (!member || !body.success) return NextResponse.json({ error: 'Data tidak valid.' }, { status: 422 });
  const results: { key: string; id: string | null }[] = [];
  for (const t of body.data.items) {
    const r = await sb.rpc('ai_apply_task', { p_key: t.key, p_title: t.title, p_description: t.description || null, p_priority: t.priority, p_due: t.due_date, p_checklist: t.checklist });
    results.push({ key: t.key, id: r.error ? null : (r.data as string) });
  }
  return NextResponse.json({ results });
}
