import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sesiRentang } from '@/lib/waktu-data';
import { batasIso, csvSesi, hitungRentang, rentangValid } from '@/lib/waktu';
import { rentangHari, rentangRiwayat, periodeRiwayat } from '@/lib/insights';

/** Ekspor CSV riwayat waktu milik pengguna yang sedang masuk (RLS membatasi ke baris miliknya sendiri). */
export async function GET(req: Request) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse('Belum masuk', { status: 401 });
  // r: 'hari' | '7' | 'bulan' (Riwayat Waktu) · '30' | '90' (Insights) · 'minggu' (lama: Senin–hari ini). '7' berarti 7 hari terakhir.
  const r = new URL(req.url).searchParams.get('r') ?? 'minggu';
  const { dari, sampai } = r === '30' || r === '90' ? rentangHari(Number(r)) : r === 'hari' || r === '7' || r === 'bulan' ? rentangRiwayat(periodeRiwayat(r)) : hitungRentang(rentangValid(r));
  const { dariIso, sampaiIso } = batasIso(dari, sampai);
  let sesi; try { sesi = await sesiRentang(sb, dariIso, sampaiIso); } catch (e: any) { return new NextResponse(e.message, { status: 500 }); }
  return new NextResponse(csvSesi(sesi), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="waktu-kerja-${dari}_${sampai}.csv"`, 'Cache-Control': 'no-store' } });
}
