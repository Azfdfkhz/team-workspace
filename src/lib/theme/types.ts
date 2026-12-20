// Tipe dan nilai bawaan tema. Satu sumber untuk server, provider, dan halaman Pengaturan.
export const MODES = ['light', 'dark', 'system'] as const;
export const DENSITIES = ['comfortable', 'compact'] as const;
export type Mode = (typeof MODES)[number];
export type Density = (typeof DENSITIES)[number];

/** preset = id di presets.ts. accent = HEX kustom "#RRGGBB" (null = pakai warna preset). */
export type ThemePrefs = { mode: Mode; preset: string; accent: string | null; density: Density };

export const DEFAULT_PREFS: ThemePrefs = { mode: 'system', preset: 'sage', accent: null, density: 'comfortable' };
export const THEME_STORAGE_KEY = 'tw-theme';
