import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootData, bootScript, cacheScript } from '@/lib/theme/boot';
import { DEFAULT_PREFS } from '@/lib/theme/types';

function fakeDom(store: Record<string, string> = {}) {
  const attrs: Record<string, string> = {}; const styles: Record<string, { textContent: string }> = {};
  const root = { setAttribute: (k: string, v: string) => { attrs[k] = v; }, removeAttribute: (k: string) => { delete attrs[k]; } };
  const document = {
    documentElement: root, head: { appendChild: (el: any) => { styles[el.id] = el; } },
    getElementById: (id: string) => styles[id] ?? null, createElement: () => ({ id: '', textContent: '' }),
  };
  const localStorage = { getItem: (k: string) => store[k] ?? null };
  return { attrs, styles, document, localStorage };
}
const run = (code: string, env: ReturnType<typeof fakeDom>) => new Function('document', 'localStorage', code)(env.document, env.localStorage);

describe('skrip anti-kedip', () => {
  it('bootScript: Sage + system = tanpa data-theme, density bawaan, tanpa CSS', () => {
    const e = fakeDom(); run(bootScript(DEFAULT_PREFS), e);
    expect(e.attrs['data-theme']).toBeUndefined(); expect(e.attrs['data-density']).toBe('comfortable'); expect(e.styles['tw-theme'].textContent).toBe('');
  });
  it('bootScript: gelap + ringkas + Ocean memasang atribut dan CSS, dan menghapus data-theme saat kembali ke system', () => {
    const e = fakeDom(); run(bootScript({ mode: 'dark', preset: 'ocean', accent: null, density: 'compact' }), e);
    expect(e.attrs['data-theme']).toBe('dark'); expect(e.attrs['data-density']).toBe('compact'); expect(e.styles['tw-theme'].textContent).toContain('--primary:');
    run(bootScript(DEFAULT_PREFS), e); expect(e.attrs['data-theme']).toBeUndefined();
  });
  it('bootData tidak memuat karakter "<" mentah di skrip', () => { expect(bootScript({ ...DEFAULT_PREFS, preset: 'plum' })).not.toMatch(/<\/?script/i); expect(bootData(DEFAULT_PREFS).theme).toBeNull(); });
  it('cacheScript: membaca cache baru dan kunci lama "tema"; data rusak tidak melempar galat', () => {
    const a = fakeDom({ 'tw-theme': JSON.stringify({ p: { mode: 'dark', density: 'compact' }, css: ':root{--primary:1 2 3}' }) }); run(cacheScript, a);
    expect(a.attrs['data-theme']).toBe('dark'); expect(a.attrs['data-density']).toBe('compact'); expect(a.styles['tw-theme'].textContent).toContain('--primary');
    const b = fakeDom({ tema: 'dark' }); run(cacheScript, b); expect(b.attrs['data-theme']).toBe('dark');
    const c = fakeDom({ 'tw-theme': '{rusak' }); expect(() => run(cacheScript, c)).not.toThrow();
  });
});

describe('migrasi 0015 user_appearance', () => {
  const sql = readFileSync('supabase/migrations/0015_user_appearance.sql', 'utf8');
  it('RLS aktif, baca hanya milik sendiri, tanpa akses tulis langsung', () => {
    expect(sql).toMatch(/alter table user_appearance enable row level security/);
    expect(sql).toMatch(/for select using \(user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/revoke all on user_appearance from anon, authenticated/);
    expect(sql).not.toMatch(/grant (insert|update|delete|all)[^;]*user_appearance/i);
  });
  it('RPC memvalidasi nilai dan hanya untuk pengguna masuk', () => {
    expect(sql).toMatch(/auth\.uid\(\) is null/); expect(sql).toMatch(/'sage','ocean','terracotta','plum','slate','custom'/);
    expect(sql).toMatch(/\^#\[0-9A-Fa-f\]\{6\}\$/); expect(sql).toMatch(/revoke execute on function set_appearance\(jsonb\) from public, anon/);
  });
  it('tidak menyentuh tabel lain', () => { expect(sql).not.toMatch(/alter table (?!user_appearance)/i); expect(sql).not.toMatch(/drop policy if exists (?!ua_read)/i); });
});
