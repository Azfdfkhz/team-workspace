import { json } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';
export async function GET() { return json({ ok: true, time: new Date().toISOString(), version: '1' }); }
