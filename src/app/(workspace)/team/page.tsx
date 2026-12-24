import { createHash, randomBytes } from 'crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember, isMgr } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import Avatar from '@/components/Avatar';
import { PageHeader, ErrorBanner, fmt } from '@/components/ui';
import ConfirmAction from '@/components/ConfirmAction';
import TransferOwnership from '@/components/TransferOwnership';
import CopyLinkButton from '@/components/documents/CopyLinkButton';

const back = (msg: string) => redirect(`/team?error=${encodeURIComponent(msg)}`);
const flag = (fd: FormData, k: string) => fd.get(k) === 'on';

async function invite(fd: FormData) {
  'use server';
  const { sb, user, member } = await requireMember();
  if (member.role !== 'leader') back('Hanya Leader yang dapat mengundang');
  const email = String(fd.get('email') ?? '').trim().toLowerCase();
  const roleId = String(fd.get('role_id') ?? '');
  if (!email.includes('@')) back('Email tidak valid');
  if (!roleId) back('Pilih role');
  const token = randomBytes(24).toString('hex');   // only the hash is stored (FR-AUTH-05)
  // kolom "role" (tingkat) diisi otomatis oleh database dari role_id
  const { error } = await sb.from('workspace_invitations').insert({ workspace_id: member.workspace_id, email, role_id: roleId, invited_by: user.id,
    token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 7 * 864e5).toISOString() });
  if (error) back(error.message);
  redirect(`/team?link=${token}`);   // shown once; share it with the invitee
}
async function setRole(userId: string, fd: FormData) {
  'use server';
  const { error } = await createClient().rpc('set_member_role', { p_user: userId, p_role: String(fd.get('role_id') ?? '') });
  if (error) back(error.message); revalidatePath('/team');
}
async function setStatus(userId: string, status: string) {
  'use server';
  const { sb, member } = await requireMember();
  const { error } = await sb.from('workspace_members').update({ status }).eq('user_id', userId).eq('workspace_id', member.workspace_id);
  if (error) back(error.message); revalidatePath('/team');
}
async function transfer(fd: FormData) {
  'use server';
  const { error } = await createClient().rpc('transfer_ownership', { p_new_leader: String(fd.get('to')) });
  if (error) back(error.message);
  redirect('/');
}
async function addRole(fd: FormData) {
  'use server';
  const { error } = await createClient().rpc('create_role', { p_name: String(fd.get('name') ?? ''), p_view_all: flag(fd, 'view_all'), p_create: flag(fd, 'create'), p_delete: flag(fd, 'delete') });
  if (error) back(error.message); revalidatePath('/team');
}
async function saveRole(roleId: string, fd: FormData) {
  'use server';
  const { error } = await createClient().rpc('update_role', { p_role: roleId, p_name: String(fd.get('name') ?? ''), p_view_all: flag(fd, 'view_all'), p_create: flag(fd, 'create'), p_delete: flag(fd, 'delete') });
  if (error) back(error.message); revalidatePath('/team');
}
async function removeRole(roleId: string) {
  'use server';
  const { error } = await createClient().rpc('delete_role', { p_role: roleId });
  if (error) back(error.message); revalidatePath('/team');
}

const Cek = ({ name, label, on, disabled }: { name: string; label: string; on: boolean; disabled?: boolean }) => (
  <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" name={name} defaultChecked={on} disabled={disabled} className="h-4 w-4" />{label}</label>);

export default async function Team(props: { searchParams: Promise<{ error?: string; link?: string }> }) {
  const searchParams = await props.searchParams;
  const { sb, member, user } = await requireMember();
  if (!isMgr(member.role)) redirect('/');
  const h = await headers();
  const leader = member.role === 'leader';
  const ws = member.workspace_id as string;
  const [{ data: members }, { data: invites }, { data: roles }] = await Promise.all([
    sb.from('workspace_members').select('user_id,role,role_id,status,joined_at,profiles(display_name,email),workspace_roles(name)').eq('workspace_id', ws).order('joined_at'),
    leader ? sb.from('workspace_invitations').select('id,email,role,status,expires_at,workspace_roles(name)').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(10) : Promise.resolve({ data: [] as any[] }),
    sb.from('workspace_roles').select('id,name,is_leader,can_view_all,can_create_task,can_delete_task').eq('workspace_id', ws).order('position'),
  ]);
  const roleList = (roles ?? []) as any[];
  const assignable = roleList.filter((r) => !r.is_leader);
  const pakai = (id: string) => ((members ?? []) as any[]).filter((m) => m.role_id === id).length;
  const nm = (x: any) => (Array.isArray(x) ? x[0] : x)?.name as string | undefined;
  const RoleSelect = ({ id, def }: { id: string; def?: string }) => (
    <select id={id} name="role_id" defaultValue={def} className="input !min-h-[32px] w-auto" required>{assignable.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>);
  return (
    <>
      <PageHeader title="Team" sub={`${members?.length ?? 0} anggota`} />
      <ErrorBanner msg={searchParams.error} />
      {searchParams.link && (() => {
        const host = h.get('x-forwarded-host') ?? h.get('host') ?? '';
        const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
        const url = `${proto}://${host}/invite/${searchParams.link}`;
        return <div role="status" className="card mb-4 space-y-3 border-primary text-sm">
          <p>Tautan undangan (tampil sekali, berlaku 7 hari). Salin dan kirim ke yang diundang:</p>
          <code className="block break-all rounded-xl bg-sunken p-3 text-xs">{url}</code>
          <CopyLinkButton url={url} />
        </div>;
      })()}
      {leader && <form action={invite} className="card mb-4 flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1"><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" /></div>
        <div><label className="label" htmlFor="role">Role</label><RoleSelect id="role" /></div>
        <button className="btn btn-primary">Buat undangan</button></form>}
      <div className="card divide-y divide-line">{(members ?? []).map((m: any) => (
        <div key={m.user_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3.5 text-sm">
          <div className="flex min-w-0 flex-1 basis-56 items-center gap-3"><Avatar name={m.profiles?.display_name} size="md" />
            <div className="min-w-0"><p className="truncate font-medium text-ink">{m.profiles?.display_name}</p><p className="truncate text-xs text-muted">{m.profiles?.email} · bergabung {fmt(m.joined_at)}</p></div></div>
          <div className="flex flex-wrap items-center gap-2"><span className={`badge ${m.status === 'active' ? 'bg-primary-soft text-primary-dark' : 'bg-warn-soft text-warn'}`}>{nm(m.workspace_roles) ?? m.role} · {m.status}</span>
            {leader && m.role !== 'leader' && <>
              <form action={setRole.bind(null, m.user_id)} className="flex gap-1"><label className="sr-only" htmlFor={`r-${m.user_id}`}>Role</label>
                <RoleSelect id={`r-${m.user_id}`} def={m.role_id ?? undefined} /><button className="btn !min-h-[32px]">Simpan</button></form>
              {m.status === 'active'
                ? <ConfirmAction action={setStatus.bind(null, m.user_id, 'suspended')} title={`Suspend ${m.profiles?.display_name ?? 'anggota'}?`} message="Anggota tidak dapat masuk ke workspace sampai diaktifkan kembali. Tugas dan datanya tidak dihapus." confirmLabel="Ya, suspend" pendingText="Memproses…" trigger="Suspend" triggerLabel={`Suspend ${m.profiles?.display_name ?? 'anggota'}`} triggerClassName="btn !min-h-[32px]" />
                : <form action={setStatus.bind(null, m.user_id, 'active')}><button className="btn !min-h-[32px]">Aktifkan</button></form>}
            </>}
          </div></div>))}</div>

      {leader && <>
        <h2 className="mb-1 mt-6 text-sm font-semibold">Role &amp; hak akses</h2>
        <p className="mb-2 text-xs text-muted">Leader tetap yang berkuasa: hanya Leader yang bisa mengundang, mengubah role, mengelola integrasi, dan transfer kepemilikan. Role lain diatur hak tugasnya di sini.</p>
        <div className="card divide-y divide-line">{roleList.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <form action={saveRole.bind(null, r.id)} className="contents">
              <div><label className="sr-only" htmlFor={`n-${r.id}`}>Nama role</label><input id={`n-${r.id}`} name="name" defaultValue={r.name} required maxLength={40} className="input !min-h-[32px] w-44" /></div>
              <Cek name="view_all" label="Lihat semua tugas" on={r.can_view_all} disabled={r.is_leader} />
              <Cek name="create" label="Tambah tugas" on={r.can_create_task} disabled={r.is_leader} />
              <Cek name="delete" label="Hapus tugas" on={r.can_delete_task} disabled={r.is_leader} />
              <span className="text-xs text-muted">{pakai(r.id)} anggota{r.is_leader ? ' · semua hak' : ''}</span>
              <button className="btn !min-h-[32px] sm:ml-auto">Simpan</button>
            </form>
            {!r.is_leader && (pakai(r.id) > 0
              ? <button type="button" disabled title="Pindahkan anggotanya dulu" className="btn !min-h-[32px] disabled:opacity-50">Hapus</button>
              : <ConfirmAction action={removeRole.bind(null, r.id)} title={`Hapus role ${r.name}?`} message="Role dihapus dari workspace. Tidak ada anggota yang memakainya." confirmLabel="Ya, hapus role" pendingText="Menghapus…" trigger="Hapus" triggerLabel={`Hapus role ${r.name}`} triggerClassName="btn !min-h-[32px]" />)}
          </div>))}</div>
        <form action={addRole} className="card mt-3 flex flex-wrap items-end gap-3">
          <div><label className="label" htmlFor="role-baru">Role baru</label><input id="role-baru" name="name" required maxLength={40} className="input" placeholder="mis. UI Designer" /></div>
          <Cek name="view_all" label="Lihat semua tugas" on /><Cek name="create" label="Tambah tugas" on /><Cek name="delete" label="Hapus tugas" on />
          <button className="btn btn-primary">Tambah role</button>
        </form></>}

      {leader && invites && invites.length > 0 && <><h2 className="mb-2 mt-6 text-sm font-semibold">Undangan terakhir</h2>
        <div className="card divide-y divide-line text-sm">{invites.map((i: any) => <div key={i.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0 truncate">{i.email} · {nm(i.workspace_roles) ?? i.role}</span><span className="shrink-0 text-muted">{i.status}</span></div>)}</div></>}
      {leader && <TransferOwnership action={transfer} members={(members ?? []).filter((m: any) => m.user_id !== user.id && m.status === 'active').map((m: any) => ({ id: m.user_id as string, name: (m.profiles?.display_name ?? 'Tanpa nama') as string }))} />}
    </>
  );
}
