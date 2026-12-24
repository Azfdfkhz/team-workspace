'use client';
// Satu-satunya pengelola tema di sisi browser. Menerapkan pilihan seketika (tanpa muat ulang),
// menyimpan cache di localStorage, dan menyimpan ke database (sumber utama untuk akun yang masuk).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PREFS, THEME_STORAGE_KEY, type ThemePrefs } from '@/lib/theme/types';
import { sanitizePrefs, themeCss, htmlAttrs } from '@/lib/theme/apply';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'local';
type Ctx = { prefs: ThemePrefs; status: SaveStatus; update: (patch: Partial<ThemePrefs>) => void; reset: () => void };
const ThemeCtx = createContext<Ctx | null>(null);
export const useTheme = () => { const c = useContext(ThemeCtx); if (!c) throw new Error('useTheme harus di dalam ThemeProvider'); return c; };

function terapkan(p: ThemePrefs) {
  const root = document.documentElement, css = themeCss(p), a = htmlAttrs(p);
  a['data-theme'] ? root.setAttribute('data-theme', a['data-theme']) : root.removeAttribute('data-theme');
  root.setAttribute('data-density', a['data-density']);
  let el = document.getElementById('tw-theme') as HTMLStyleElement | null;
  if (!el) { el = document.createElement('style'); el.id = 'tw-theme'; document.head.appendChild(el); }
  el.textContent = css;
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ p, css })); localStorage.removeItem('tema'); } catch { /* penyimpanan diblokir: tema tetap berlaku untuk sesi ini */ }
}

export default function ThemeProvider({ initial, persist, children }: { initial: ThemePrefs; persist: (p: ThemePrefs) => Promise<{ ok: boolean }>; children: ReactNode }) {
  const [prefs, setPrefs] = useState<ThemePrefs>(initial);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cur = useRef(prefs);

  // Hanya saat pertama dipasang: selaraskan cache dengan database. Render ulang layout tidak boleh menimpa pilihan yang baru diubah.
  useEffect(() => { terapkan(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const simpan = useCallback((p: ThemePrefs, segera: boolean) => {
    clearTimeout(timer.current); setStatus('saving');
    timer.current = setTimeout(() => { persist(p).then((r) => setStatus(r.ok ? 'saved' : 'local')).catch(() => setStatus('local')); }, segera ? 0 : 500);
  }, [persist]);

  const pasang = useCallback((next: ThemePrefs, segera: boolean) => { cur.current = next; setPrefs(next); terapkan(next); simpan(next, segera); }, [simpan]);
  const update = useCallback((patch: Partial<ThemePrefs>) => pasang(sanitizePrefs({ ...cur.current, ...patch }), false), [pasang]);
  const reset = useCallback(() => pasang(DEFAULT_PREFS, true), [pasang]);

  const value = useMemo(() => ({ prefs, status, update, reset }), [prefs, status, update, reset]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
