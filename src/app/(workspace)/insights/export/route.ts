import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sesiRentang } from '@/lib/waktu-data';
import { batasIso, csvSesi, hitungRentang, rentangValid } from '@/lib/waktu';

/** Ekspor CSV riwayat waktu milik pengguna yang sedang masuk (RLS membatasi ke baris miliknya sendiri). */
export async function GET(req: Request) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse('Belum masuk', { status: 401 });
  const r = rentangValid(new URL(req.url).searchParams.get('r') ?? undefined);
  const { dari, sampai } = hitungRentang(r); const { dariIso, sampaiIso } = batasIso(dari, sampai);
  let sesi; try { sesi = await sesiRentang(sb, dariIso, sampaiIso); } catch (e: any) { return new NextResponse(e.message, { status: 500 }); }
  return new NextResponse(csvSesi(sesi), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="waktu-kerja-${r === 'bulan' ? 'bulan-ini' : 'minggu-ini'}-${sampai}.csv"`, 'Cache-Control': 'no-store' } });
}
