import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { requireMember, roleLabel as labelRole } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ErrorBanner, fmt, arr } from '@/components/ui';
import { missingConfig } from '@/lib/google/oauth';
import { initials } from '@/lib/activity';
import { nilaiNotif } from '@/lib/notif-prefs';
import ThemeToggle from '@/components/ThemeToggle';
import BukaTutorial from '@/components/BukaTutorial';
import TabPengaturan, { type TabId } from '@/components/settings/TabPengaturan';
import NotifToggles from '@/components/settings/NotifToggles';
import WorkspaceForm from '@/components/settings/WorkspaceForm';
import { signOut, simpanPilihanNotif } from '../actions';

const pesan = (tab: TabId, msg: string) => `/settings?tab=${tab}&error=${encodeURIComponent(msg)}`;

async function simpanProfil(fd: FormData) {
  'use server';
  const nama = String(fd.get('display_name') ?? '').trim();
  if (!nama) redirect(pesan('akun', 'Nama tampilan wajib diisi.'));
  if (nama.length > 80) redirect(pesan('akun', 'Nama tampilan maksimal 80 karakter.'));
  const sb = createClient(); const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data, error } = await sb.from('profiles').update({ display_name: nama, updated_at: new Date().toISOString() }).eq('id', user.id).select('id');
  if (error || !data?.length) redirect(pesan('akun', 'Nama gagal disimpan. Coba lagi.'));
  revalidatePath('/', 'layout');
  redirect('/settings?tab=akun&saved=profil');
}
async function simpanWorkspace(fd: FormData) {
  'use server';
  const name = String(fd.get('name') ?? '').trim();
  if (!name) redirect(pesan('workspace', 'Nama workspace wajib diisi.'));
  if (name.length > 120) redirect(pesan('workspace', 'Nama workspace maksimal 120 karakter.'));
  const sb = createClient(); const { data: w, error: re } = await sb.from('workspaces').select('id').single();
  if (re || !w) redirect(pesan('workspace', 'Workspace tidak ditemukan.'));
  const { data: upd, error } = await sb.from('workspaces').update({ name, description: String(fd.get('description') ?? '').trim(), updated_at: new Date().toISOString() }).eq('id', w.id).select('id');
  // RLS yang menolak update tidak menghasilkan error, hanya 0 baris -> harus dianggap gagal.
  if (error || !upd?.length) redirect(pesan('workspace', 'Pengaturan gagal disimpan. Hanya Leader yang dapat mengubahnya.'));
  revalidatePath('/', 'layout');
  redirect('/settings?tab=workspace&saved=workspace');
}
async function putuskanDrive() {
  'use server';
  const { error } = await createClient().rpc('disconnect_drive');   // hanya Leader (dicek di database)
  if (error) redirect(pesan('integrasi', error.message));
  redirect('/settings?tab=integrasi&drive=disconnected');
}

type DriveRow = { connected: boolean; account_email: string | null; connected_at: string | null; root_folder_id: string | null };
const NAMA_PERAN: Record<string, string> = { leader: 'Leader', management: 'Management', member: 'Member' };
const TAB_VALID: TabId[] = ['akun', 'notifikasi', 'workspace', 'integrasi'];

function Baris({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4 border-b border-line py-3.5 text-sm last:border-b-0"><dt className="text-muted">{k}</dt><dd className="min-w-0 text-right font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd></div>;
}
const Terkunci = ({ judul, children }: { judul: string; children: React.ReactNode }) => (
  <>
    <section className="card"><h2 className="mb-1 text-lg">{judul}</h2><dl>{children}</dl></section>
  </>
);

export default async function Settings({ searchParams }: { searchParams: { tab?: string; error?: string; drive?: string; saved?: string } }) {
  const { sb, user, member } = await requireMember();
  const role: string = member.role;
  const isLeader = role === 'leader';
  // Setelah sambung Google, aplikasi kembali ke /settings?drive=... tanpa tab: buka tab Integrasi.
  const tab: TabId = TAB_VALID.includes(searchParams.tab as TabId) ? (searchParams.tab as TabId) : searchParams.drive ? 'integrasi' : 'akun';

  const notice = searchParams.saved === 'profil' ? 'Profil disimpan.' : searchParams.saved === 'workspace' ? 'Pengaturan workspace disimpan.'
    : searchParams.drive === 'connected' ? 'Google Drive berhasil terhubung.'
    : searchParams.drive === 'disconnected' ? 'Koneksi Google Drive diputus. File yang sudah ada di Drive tidak dihapus.' : null;

  // Hanya data tab yang sedang dibuka yang diambil.
  let konten: React.ReactNode = null;

  if (tab === 'akun') {
    const { data: p } = await sb.from('profiles').select('display_name,email').eq('id', user.id).maybeSingle();
    const nama = (p?.display_name as string | null) || user.email?.split('@')[0] || '';
    konten = (<>
      <section className="card" aria-labelledby="profil-title">
        <h2 id="profil-title" className="mb-4 text-lg">Profil</h2>
        <div className="mb-5 flex items-center gap-4">
          <span aria-hidden className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-peach text-base font-bold text-peach-ink">{initials(nama)}</span>
          <div><p className="text-sm font-medium text-ink">Foto profil</p><p className="text-xs text-muted">Sementara memakai inisial namamu.</p></div>
        </div>
        <form action={simpanProfil} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="display_name">Nama tampilan</label><input id="display_name" name="display_name" defaultValue={nama} required maxLength={80} className="input" /></div>
            <div><label className="label" htmlFor="email">Email (dari akun Google)</label><input id="email" value={(p?.email as string) || user.email || ''} readOnly className="input bg-sunken text-muted" /></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="badge bg-primary-soft text-primary-dark"><span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />{labelRole(member)}</span>
            <button className="btn btn-primary">Simpan profil</button>
          </div>
        </form>
      </section>
      <section className="card mt-4" aria-labelledby="tema-title">
        <h2 id="tema-title" className="text-lg">Tampilan</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Langsung diterapkan. Pilihan hanya berlaku di browser ini.</p>
        <ThemeToggle />
      </section>
      <section className="card mt-4 flex flex-wrap items-center justify-between gap-3" aria-labelledby="tutorial-title">
        <div><h2 id="tutorial-title" className="text-base">Tutorial</h2><p className="mt-0.5 text-sm text-muted">Panduan singkat yang menyorot tiap menu dan fungsinya.</p></div>
        <BukaTutorial />
      </section>
      <section className="card mt-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-base">Keluar dari akun</h2><p className="mt-0.5 text-sm text-muted">Kamu perlu masuk lagi untuk membuka workspace.</p></div>
        <form action={signOut}><button className="btn">Keluar</button></form>
      </section>
    </>);
  }

  if (tab === 'notifikasi') {
    const { data: np } = await sb.from('notification_preferences').select('prefs').eq('user_id', user.id).maybeSingle();
    konten = <NotifToggles nilaiAwal={nilaiNotif(np?.prefs as Record<string, unknown> | null)} tampilkanReview={isLeader || role === 'management'} simpan={simpanPilihanNotif} />;
  }

  if (tab === 'workspace') {
    const [{ data: w }, { data: ang }] = await Promise.all([
      sb.from('workspaces').select('name,description,timezone').single(),
      sb.from('workspace_members').select('role, workspace_roles(name), profiles(display_name)').eq('status', 'active').eq('workspace_id', member.workspace_id),
    ]);
    const daftar = (ang ?? []) as any[];
    const jml = (r: string) => daftar.filter((a) => a.role === r).length;
    const namaLeader = arr<any>(daftar.find((a) => a.role === 'leader')?.profiles)[0]?.display_name as string | undefined;
    if (isLeader) {
      konten = (<>
        <WorkspaceForm aksi={simpanWorkspace} nama={w?.name ?? ''} deskripsi={w?.description ?? ''} zona={w?.timezone ?? 'Asia/Jakarta'} />
        <section className="card mt-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base">Anggota</h2>
            <p className="mt-0.5 text-sm text-muted">{daftar.length} anggota · {jml('leader')} Leader</p></div>
          <Link href="/team" className="btn">Kelola anggota</Link>
        </section>
      </>);
    } else {
      konten = (<>
        <Terkunci judul="Workspace">
          <Baris k="Nama" v={w?.name ?? '—'} /><Baris k="Anggota" v={daftar.length} /><Baris k="Peranmu" v={labelRole(member)} />
        </Terkunci>
        <p role="note" className="mt-4 rounded-2xl bg-info-soft p-4 text-sm text-info">Hanya Leader yang dapat mengubah bagian ini.{namaLeader && <> Hubungi <b>{namaLeader}</b> bila perlu perubahan.</>}</p>
      </>);
    }
  }

  if (tab === 'integrasi') {
    if (!isLeader) {
      konten = <p role="note" className="rounded-2xl bg-info-soft p-4 text-sm text-info">Integrasi Google Drive hanya dapat dikelola oleh Leader.</p>;
    } else {
      const [{ data: ds, error: driveErr }, { data: docs }] = await Promise.all([sb.rpc('drive_status'), sb.from('documents').select('doc_type')]);
      const drive = (ds as DriveRow[] | null)?.[0];
      const missing = missingConfig();
      const hitung = new Map<string, number>();
      for (const d of (docs ?? []) as { doc_type: string }[]) hitung.set(d.doc_type, (hitung.get(d.doc_type) ?? 0) + 1);
      const rincian = [...hitung].sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n} ${t}`).join(' dan ');
      const idFolder = drive?.root_folder_id && /^[A-Za-z0-9_-]{6,120}$/.test(drive.root_folder_id) ? drive.root_folder_id : null;
      konten = (<>
        <section className="card" aria-labelledby="drive-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span aria-hidden className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-sm font-bold text-primary-dark">GD</span>
              <div><h2 id="drive-title" className="text-lg">Google Drive</h2>
                {drive?.connected ? <span className="badge mt-1 bg-primary-soft text-primary-dark"><span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />Terhubung</span>
                  : <span className="badge mt-1 bg-neutral-soft text-muted">Belum terhubung</span>}</div>
            </div>
            {drive?.connected && <a className="btn" href="/api/google/connect">Ganti akun</a>}
            {!drive?.connected && !driveErr && missing.length === 0 && <a className="btn btn-primary" href="/api/google/connect">Hubungkan Google Drive</a>}
          </div>
          {driveErr ? <p className="mt-4 text-sm text-muted">Fitur Drive belum aktif di database (migration 0004 belum diterapkan).</p>
            : drive?.connected ? (
              <dl className="mt-4">
                <Baris k="Akun" v={drive.account_email ?? '—'} />
                <Baris k="Folder utama" v={idFolder ? <a className="text-primary-deep underline-offset-2 hover:underline" href={`https://drive.google.com/drive/folders/${idFolder}`} target="_blank" rel="noopener noreferrer">Team Workspace<Icon name="external" className="ml-1 inline h-3.5 w-3.5 align-[-2px]" /></a> : 'Team Workspace'} />
                <Baris k="Terhubung sejak" v={fmt(drive.connected_at)} />
              </dl>
            ) : (
              <>
                <p className="mt-4 text-sm text-muted">Hubungkan satu akun Google agar semua file hasil kerja tim disimpan di Drive. Folder &quot;Team Workspace&quot; dibuat otomatis. Aplikasi membaca Google Docs/Sheets yang dibagikan ke akun ini dan hanya menulis ke sel PIC, Deadline, dan Status pada Sheets bermode Input &amp; Output.</p>
                {missing.length > 0 && <p className="mt-3 text-sm text-bad">Belum bisa dihubungkan. Isi dulu di .env.local: {missing.join(', ')}</p>}
              </>
            )}
          {drive?.connected && <p className="mt-3 text-xs leading-5 text-muted">Bila dokumen gagal tampil karena izin, tekan &quot;Ganti akun&quot; lalu centang semua izin (Docs &amp; Sheets).</p>}
        </section>
        <section className="card mt-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base">Dokumen di aplikasi</h2><p className="mt-0.5 text-sm text-muted">{docs?.length ? `${docs.length} dokumen · ${rincian}` : 'Belum ada dokumen'}</p></div>
          <Link href="/documents" className="btn">Kelola dokumen</Link>
        </section>
        {drive?.connected && (
          <details className="card mt-4 group">
            <summary className="cursor-pointer list-none text-sm font-semibold text-bad focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Icon name="right" className="mr-1.5 inline h-3.5 w-3.5 align-[-2px] transition-transform group-open:rotate-90" />Putuskan koneksi</summary>
            <p className="mt-3 text-sm text-muted">Aplikasi tidak lagi bisa membaca atau menyimpan ke Google Drive. File yang sudah ada di Drive tidak dihapus.</p>
            <form action={putuskanDrive} className="mt-3"><button className="btn btn-danger">Putuskan Google Drive</button></form>
          </details>
        )}
      </>);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 text-center">
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">Pengaturan</h1>
        <p className="mt-1 text-sm text-muted">Atur akun dan workspace-mu</p>
      </header>
      <TabPengaturan aktif={tab} isLeader={isLeader} />
      <ErrorBanner msg={searchParams.error} />
      {notice && <div role="status" className="mb-4 rounded-xl border border-primary/30 bg-primary-light p-3 text-sm text-primary">{notice}</div>}
      {konten}
    </div>
  );
}
