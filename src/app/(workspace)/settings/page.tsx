import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { PageHeader, ErrorBanner, fmt } from '@/components/ui';
import { missingConfig } from '@/lib/google/oauth';
import ThemeToggle from '@/components/ThemeToggle';
import BukaTutorial from '@/components/BukaTutorial';
import { signOut } from '../actions';

async function save(fd: FormData) {
  'use server';
  const name = String(fd.get('name') ?? '').trim();
  if (!name) redirect(`/settings?error=${encodeURIComponent('Nama workspace wajib diisi.')}`);
  if (name.length > 120) redirect(`/settings?error=${encodeURIComponent('Nama workspace maksimal 120 karakter.')}`);
  const sb = createClient(); const { data: w, error: re } = await sb.from('workspaces').select('id').single();
  if (re || !w) redirect(`/settings?error=${encodeURIComponent('Workspace tidak ditemukan.')}`);
  const { data: upd, error } = await sb.from('workspaces').update({ name, description: String(fd.get('description') ?? '').trim(), updated_at: new Date().toISOString() }).eq('id', w.id).select('id');
  // RLS yang menolak update tidak menghasilkan error, hanya 0 baris -> harus dianggap gagal.
  if (error || !upd?.length) redirect(`/settings?error=${encodeURIComponent('Pengaturan gagal disimpan. Hanya Leader yang dapat mengubahnya.')}`);
  revalidatePath('/settings');
  redirect('/settings?saved=1');
}
async function disconnectDrive() {
  'use server';
  const { error } = await createClient().rpc('disconnect_drive');   // hanya Leader (dicek di database)
  if (error) redirect(`/settings?error=${encodeURIComponent(error.message)}`);
  redirect('/settings?drive=disconnected');
}
type DriveRow = { connected: boolean; account_email: string | null; connected_at: string | null };
export default async function Settings({ searchParams }: { searchParams: { error?: string; drive?: string; saved?: string } }) {
  const { sb, member } = await requireMember();
  // Semua anggota boleh membuka Settings (untuk memilih tema), tetapi
  // pengaturan workspace dan Google Drive hanya tampil untuk Leader.
  const isLeader = member.role === 'leader';
  // Dua pertanyaan ke Supabase dijalankan BERSAMAAN (bukan antri satu per satu).
  const [{ data: w }, { data: ds, error: driveErr }] = await Promise.all([
    isLeader ? sb.from('workspaces').select('name,description,timezone').single() : Promise.resolve({ data: null }),
    isLeader ? sb.rpc('drive_status') : Promise.resolve({ data: null, error: null }),
  ]);
  const drive = (ds as DriveRow[] | null)?.[0];
  const missing = missingConfig();
  const notice = searchParams.saved === '1' ? 'Pengaturan workspace disimpan.' : searchParams.drive === 'connected' ? 'Google Drive berhasil terhubung.'
    : searchParams.drive === 'disconnected' ? 'Koneksi Google Drive diputus. File yang sudah ada di Drive tidak dihapus.' : null;
  return (
    <>
      <PageHeader title="Settings" sub={isLeader ? `Zona waktu: ${w?.timezone}` : 'Pengaturan tampilan'} />
      <ErrorBanner msg={searchParams.error} />
      {notice && <div role="status" className="mb-4 max-w-lg rounded-xl border border-primary/30 bg-primary-light p-3 text-sm text-primary">{notice}</div>}
      <section className="card mb-4 max-w-lg space-y-3" aria-labelledby="tema-title">
        <h2 id="tema-title">Tampilan</h2>
        <p className="text-sm text-muted">Pilih tema terang atau gelap. &quot;Otomatis&quot; mengikuti pengaturan perangkatmu. Pilihan ini hanya berlaku di browser ini.</p>
        <ThemeToggle />
      </section>
            <section className="card mb-4 max-w-lg space-y-3" aria-labelledby="tutorial-title">
        <h2 id="tutorial-title">Tutorial</h2>
        <p className="text-sm text-muted">Lihat lagi panduan singkat yang menyorot tiap menu dan menjelaskan fungsinya.</p>
        <BukaTutorial />
      </section>
      
      {isLeader && (<>
      <form action={save} className="card max-w-lg space-y-3">
        <div><label className="label" htmlFor="name">Nama workspace</label><input id="name" name="name" defaultValue={w?.name} required className="input" /></div>
        <div><label className="label" htmlFor="description">Deskripsi</label><textarea id="description" name="description" defaultValue={w?.description ?? ''} rows={3} className="input py-2" /></div>
        <button className="btn btn-primary">Simpan</button></form>
      <section className="card mt-4 max-w-lg space-y-3" aria-labelledby="drive-title">
        <h2 id="drive-title">Google Drive</h2>
        {driveErr ? (
          <p className="text-sm text-muted">Fitur Drive belum aktif di database (migration 0004 belum diterapkan).</p>
        ) : drive?.connected ? (
          <>
            <p className="text-sm"><span className="font-medium text-ok">● Terhubung</span> sebagai <b>{drive.account_email}</b>
              <span className="text-muted"> · sejak {fmt(drive.connected_at)}</span></p>
            <p className="text-sm text-muted">File hasil kerja tim disimpan di folder Drive akun ini. Dokumen Google Docs/Sheets yang dibagikan ke akun ini bisa ditampilkan di halaman Dokumen.</p>
            <p className="text-sm text-muted">Setelah pembaruan halaman Dokumen, izin baru dibutuhkan (Docs &amp; Sheets). Bila dokumen gagal tampil karena izin, tekan &quot;Ganti akun Google&quot; lalu centang semua izin.</p>
            <div className="flex flex-wrap gap-2">
              <a className="btn" href="/api/google/connect">Ganti akun Google</a>
              <form action={disconnectDrive}><button className="btn btn-danger">Putuskan koneksi</button></form>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Belum terhubung. Hubungkan satu akun Google agar semua file hasil kerja tim disimpan di Drive.
              Folder &quot;Team Workspace&quot; dibuat otomatis. Aplikasi membaca Google Docs/Sheets yang dibagikan ke akun ini dan hanya menulis ke sel PIC, Deadline, dan Status pada Sheets bermode Input &amp; Output.</p>
            {missing.length > 0 && <p className="text-sm text-bad">Belum bisa dihubungkan. Isi dulu di .env.local: {missing.join(', ')}</p>}
            {missing.length === 0 && <a className="btn btn-primary" href="/api/google/connect">Hubungkan Google Drive</a>}
          </>
        )}
      </section>
      </>)}
      <form action={signOut} className="mt-4"><button className="btn">Keluar</button></form>
    </>
  );
}