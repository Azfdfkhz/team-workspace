import { ctx, json, must, requireMgr, route } from '@/lib/desktop/http';
export const dynamic = 'force-dynamic';

// Daftar Google Sheets di menu Dokumen + status Drive: bahan kartu "Simpan ke Spreadsheet" di form Tugas Baru (sama dengan web).
export const GET = route(async (req) => {
  const c = await ctx(req); requireMgr(c);
  const [docs, drive] = await Promise.all([
    c.sb.from('documents').select('id,title,doc_type').eq('kind', 'sheet').order('updated_at', { ascending: false }).limit(100),
    c.sb.rpc('drive_status'),
  ]);
  const st = Array.isArray(drive.data) ? drive.data[0] : drive.data;
  return json({ drive_connected: !!st?.connected, items: (must(docs) as any[]).map((d) => ({ id: d.id, title: d.title, doc_type: d.doc_type })) });
});
