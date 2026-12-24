// Membuka file yang disimpan di Google Drive untuk anggota workspace.
// Browser TIDAK pernah melihat token Google: server mengambil file dari Drive lalu meneruskannya.
// Siapa yang boleh melihat ditentukan database (RLS): kalau pengguna tidak boleh melihat tugasnya, baris file tidak akan terbaca.
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getDriveAccess } from '@/lib/google/connection';
import { openFile } from '@/lib/google/drive';

export const dynamic = 'force-dynamic';

// Hanya tipe ini yang boleh tampil langsung di halaman; sisanya diunduh.
const INLINE = (m: string) => m === 'application/pdf' || /^image\/(png|jpeg|webp|gif)$/.test(m);

export async function GET(_req: NextRequest, props: { params: Promise<{ versionId: string }> }) {
  const params = await props.params;
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse('Silakan masuk dulu.', { status: 401 });

  // RLS: baris ini hanya terbaca bila pengguna boleh melihat tugas pemiliknya.
  const { data: v } = await sb.from('attachment_versions').select('provider_file_id, file_name, mime_type').eq('id', params.versionId).maybeSingle();
  if (!v?.provider_file_id) return new NextResponse('File tidak ditemukan.', { status: 404 });

  let upstream: Response;
  try {
    const drive = await getDriveAccess(sb);
    if (!drive) return new NextResponse('Google Drive belum terhubung.', { status: 503 });
    upstream = await openFile(drive.accessToken, v.provider_file_id);
  } catch (e) {
    return new NextResponse(e instanceof Error ? e.message : 'Gagal membuka file.', { status: 502 });
  }
  if (upstream.status === 404) return new NextResponse('File sudah tidak ada di Google Drive (mungkin dihapus).', { status: 404 });
  if (!upstream.ok || !upstream.body) return new NextResponse('Google Drive menolak permintaan.', { status: 502 });

  // Tipe dari pengunggah tidak dipercaya: hanya PDF & gambar umum yang boleh tampil langsung.
  // Selain itu (model 3D, zip, html, dst.) SELALU diunduh sebagai file biasa.
  const claimed = v.mime_type ?? '';
  const inline = INLINE(claimed);
  const headers: Record<string, string> = {
    'Content-Type': inline ? claimed : 'application/octet-stream',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(v.file_name ?? 'file')}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  };
  const len = upstream.headers.get('content-length');
  if (len) headers['Content-Length'] = len;   // browser bisa menampilkan progres unduhan file besar
  return new NextResponse(upstream.body, { headers });
}
