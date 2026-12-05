import type { Role } from './task-status';
export type Action = 'task.create'|'task.delete'|'task.viewAll'|'task.assign'|'task.review'|'user.invite'|'user.changeRole'|'role.manage'|'integration.configure'|'workspace.delete';
/** Hak tugas (lihat semua / tambah / hapus) diatur per role kustom lewat workspace_roles (migration 0012).
 *  Matriks ini hanya fallback berdasarkan tingkat (Leader/Management/Member) bila data role belum ada.
 *  Leader tetap yang berkuasa: undang, ubah role, kelola role, integrasi, hapus workspace. */
const MATRIX: Record<Action, Role[]> = {
  'task.create': ['leader','management'], 'task.delete': ['leader','management'], 'task.viewAll': ['leader','management'],
  'task.assign': ['leader','management'], 'task.review': ['leader','management'],
  'user.invite': ['leader'], 'user.changeRole': ['leader'], 'role.manage': ['leader'], 'integration.configure': ['leader'], 'workspace.delete': ['leader'],
};
export const can = (role: Role, a: Action) => MATRIX[a].includes(role);

const isMgr = (r?: string) => r === 'leader' || r === 'management';
/** Hak per role kustom (lihat migration 0012). Leader selalu punya semua hak. */
export type RoleInfo = { name: string; is_leader: boolean; can_view_all: boolean; can_create_task: boolean; can_delete_task: boolean };
export function roleInfo(member: any): RoleInfo | null {
  const r = Array.isArray(member?.workspace_roles) ? member.workspace_roles[0] : member?.workspace_roles;
  return r ?? null;
}
/** viewAll = lihat semua tugas, create = tambah tugas, delete = hapus tugas. Tanpa data role (basis data lama) memakai tingkat enum. */
export function perm(member: any, p: 'viewAll' | 'create' | 'delete'): boolean {
  if (!member) return false;
  if (member.role === 'leader') return true;
  const r = roleInfo(member);
  if (!r) return isMgr(member.role);
  return r.is_leader || (p === 'viewAll' ? r.can_view_all : p === 'create' ? r.can_create_task : r.can_delete_task);
}
export const roleLabel = (member: any): string =>
  roleInfo(member)?.name ?? ({ leader: 'Leader', management: 'Management', member: 'Member' } as Record<string, string>)[member?.role as string] ?? 'Member';
