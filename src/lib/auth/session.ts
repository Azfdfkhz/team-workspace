import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
export const isMgr = (r?: string) => r === 'leader' || r === 'management';
export { perm, roleInfo, roleLabel, type RoleInfo } from '@/lib/permissions/roles';
export type WorkspaceItem = { id: string; name: string; role_name: string | null; is_leader: boolean; is_active: boolean };
/** Authenticated context. Authorization itself is enforced by RLS/RPCs; this only shapes the UI.
 *  cache(): dalam SATU permintaan halaman, layout dan page memanggil fungsi ini bersamaan;
 *  dengan cache() pengecekan ke Supabase hanya dijalankan sekali, hasilnya dipakai bersama. */
export const getCtx = cache(async () => {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  // Satu orang boleh ada di banyak workspace; yang sedang dibuka disimpan di database (user_active_workspace).
  const { data: wsList, error: wsErr } = await sb.rpc('my_workspaces');
  if (wsErr) throw new Error(`Gagal membaca daftar workspace: ${wsErr.message}`);
  const workspaces = ((wsList ?? []) as WorkspaceItem[]);
  const aktif = workspaces.find((w) => w.is_active);
  if (!aktif) return { sb, user, member: null as any, workspaces };
  const { data: member, error } = await sb.from('workspace_members')
    .select('workspace_id, role, role_id, workspaces(name), workspace_roles(name,is_leader,can_view_all,can_create_task,can_delete_task)')
    .eq('user_id', user.id).eq('status', 'active').eq('workspace_id', aktif.id).maybeSingle();
  // Do not mistake a failed query (e.g. missing grants) for "no workspace yet".
  if (error) throw new Error(`Gagal membaca keanggotaan workspace: ${error.message}`);
  return { sb, user, member: member as any, workspaces };
});
export async function requireMember() {
  const c = await getCtx();
  if (!c.member) redirect('/');
  return c as typeof c & { member: any };
}

/** Nama tampilan pengguna (untuk sapaan & avatar). Dipakai bersama layout dan page lewat cache(). */
export const getProfile = cache(async () => {
  const { sb, user } = await getCtx();
  const { data } = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
  const name = (data?.display_name as string | undefined) || user.email?.split('@')[0] || 'Pengguna';
  return { name };
});
