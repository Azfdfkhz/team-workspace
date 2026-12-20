import { DEFAULT_PREFS, DENSITIES, MODES, type ThemePrefs } from './types';
import { deriveAccent, deriveTheme, normalizeHex, type AccentVars } from './color';
import { getPreset, PRESETS } from './presets';

/** Rapikan data dari mana pun (localStorage, database, form) menjadi ThemePrefs yang aman. */
export function sanitizePrefs(raw: unknown): ThemePrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode = MODES.includes(r.mode as never) ? (r.mode as ThemePrefs['mode']) : DEFAULT_PREFS.mode;
  const density = DENSITIES.includes(r.density as never) ? (r.density as ThemePrefs['density']) : DEFAULT_PREFS.density;
  const preset = typeof r.preset === 'string' && (r.preset === 'custom' || PRESETS.some((p) => p.id === r.preset)) ? r.preset : DEFAULT_PREFS.preset;
  const accent = typeof r.accent === 'string' ? normalizeHex(r.accent) : null;
  return { mode, density, preset: preset === 'custom' && !accent ? DEFAULT_PREFS.preset : preset, accent: preset === 'custom' ? accent : null };
}

/** HEX aksen yang berlaku: kustom bila preset "custom", selain itu warna preset (Sage = null). */
export const effectiveAccent = (p: ThemePrefs): string | null => (p.preset === 'custom' ? p.accent : getPreset(p.preset).accent);

const decl = (v: AccentVars) => Object.entries(v).map(([k, [r, g, b]]) => `--${k}:${r} ${g} ${b}`).join(';');

/**
 * CSS penimpa untuk terang, gelap otomatis, dan gelap manual. Kosong untuk Sage.
 * Preset bukan-Sage = tema penuh (netral + aksen); HEX kustom = aksen saja di atas netral Sage.
 */
export function themeCss(p: ThemePrefs): string {
  const hex = effectiveAccent(p);
  if (!hex) return '';
  const preset = getPreset(p.preset);
  const mk = (scheme: 'light' | 'dark') => decl(p.preset !== 'custom' && preset.neutral ? deriveTheme(hex, preset.neutral, scheme) : deriveAccent(hex, scheme));
  const light = mk('light'), dark = mk('dark');
  return `:root{${light}}@media (prefers-color-scheme:dark){:root:not([data-theme='light']){${dark}}}:root[data-theme='dark']{${dark}}`;
}
export const accentCss = themeCss;

/** Atribut untuk <html>. mode "system" tidak memasang data-theme (mengikuti perangkat). */
export function htmlAttrs(p: ThemePrefs): { 'data-theme'?: 'light' | 'dark'; 'data-density': string } {
  return { ...(p.mode === 'system' ? {} : { 'data-theme': p.mode }), 'data-density': p.density };
}
