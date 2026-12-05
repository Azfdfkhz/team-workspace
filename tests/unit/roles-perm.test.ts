import { describe, it, expect } from 'vitest';
import { perm, roleLabel, can } from '@/lib/permissions/roles';

const m = (role: string, r?: Partial<{ name: string; is_leader: boolean; can_view_all: boolean; can_create_task: boolean; can_delete_task: boolean }>) =>
  ({ role, workspace_roles: r ? { name: 'X', is_leader: false, can_view_all: true, can_create_task: true, can_delete_task: true, ...r } : null });

describe('hak per role kustom (0012)', () => {
  it('Leader selalu punya semua hak', () => {
    for (const p of ['viewAll', 'create', 'delete'] as const) expect(perm(m('leader', { is_leader: true, can_delete_task: false }), p)).toBe(true);
  });
  it('3D Asset & Script Develop setara: lihat semua, tambah, hapus', () => {
    for (const n of ['3D Asset', 'Script Develop']) for (const p of ['viewAll', 'create', 'delete'] as const) expect(perm(m('management', { name: n }), p)).toBe(true);
  });
  it('hak dapat dimatikan satu per satu oleh Leader', () => {
    const x = m('management', { can_delete_task: false });
    expect(perm(x, 'delete')).toBe(false); expect(perm(x, 'create')).toBe(true); expect(perm(x, 'viewAll')).toBe(true);
  });
  it('tanpa data role memakai tingkat enum (kompatibel basis data lama)', () => {
    expect(perm(m('management'), 'create')).toBe(true); expect(perm(m('member'), 'create')).toBe(false); expect(perm(null, 'create')).toBe(false);
  });
  it('label memakai nama role kustom', () => {
    expect(roleLabel(m('management', { name: '3D Asset' }))).toBe('3D Asset'); expect(roleLabel(m('member'))).toBe('Member');
  });
  it('hanya Leader yang berkuasa atas role & undangan', () => {
    expect(can('leader', 'role.manage')).toBe(true); expect(can('management', 'role.manage')).toBe(false); expect(can('management', 'user.invite')).toBe(false);
  });
});
