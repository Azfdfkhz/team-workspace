// Utilitas warna murni (tanpa DOM) supaya bisa diuji. Semua nilai RGB berformat [r, g, b] 0-255.
export type RGB = [number, number, number];

const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f]{3})$/i;

/** "#abc" / "ABCDEF" -> "#AABBCC". Mengembalikan null bila bukan HEX yang sah. */
export function normalizeHex(input: string): string | null {
  const t = (input ?? '').trim();
  const m6 = HEX6.exec(t);
  if (m6) return '#' + m6[1].toUpperCase();
  const m3 = HEX3.exec(t);
  if (m3) return '#' + m3[1].split('').map((c) => c + c).join('').toUpperCase();
  return null;
}
export const hexToRgb = (hex: string): RGB => {
  const n = normalizeHex(hex); if (!n) throw new Error('HEX tidak valid');
  return [parseInt(n.slice(1, 3), 16), parseInt(n.slice(3, 5), 16), parseInt(n.slice(5, 7), 16)];
};
export const rgbToHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ([r, g, b]: RGB) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export function contrast(a: RGB, b: RGB): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255, max = Math.max(R, G, B), min = Math.min(R, G, B), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
export function hslToRgb([h, s, l]: [number, number, number]): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255].map((v) => Math.round(Math.min(255, Math.max(0, v)))) as RGB;
}
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGB;

/** Ubah kecerahan (L pada HSL) sampai kontras terhadap semua latar mencapai `min`. Arah: 'darker' atau 'lighter'. */
export function fit(base: RGB, against: RGB[], min: number, dir: 'darker' | 'lighter'): RGB {
  const [h, s, l0] = rgbToHsl(base);
  let l = l0;
  for (let i = 0; i < 100; i++) {
    const c = hslToRgb([h, s, l]);
    if (against.every((bg) => contrast(c, bg) >= min)) return c;
    l += dir === 'darker' ? -0.01 : 0.01;
    if (l < 0 || l > 1) break;
  }
  return hslToRgb([h, s, dir === 'darker' ? 0 : 1]);
}

const WHITE: RGB = [255, 255, 255];
const INK: RGB = [22, 48, 43];
// Latar tetap tiap skema (cocok dengan palet Sage di globals.css).
const LIGHT_BG = { surface: WHITE, canvas: [241, 243, 240] as RGB };
const DARK_BG = { surface: [22, 48, 43] as RGB, canvas: [15, 33, 29] as RGB };

export type Scheme = 'light' | 'dark';
export type AccentVars = Record<string, RGB>;

/**
 * Turunkan token aksen dari satu warna HEX. Dijamin: teks `primary` terbaca (≥4,5:1) di atas
 * surface dan primary-soft; tombol `primary-deep` terbaca dengan `on-primary` (≥4,5:1).
 */
export type Backdrop = { surface: RGB; canvas: RGB };
export function deriveAccent(hex: string, scheme: Scheme, bg?: Backdrop): AccentVars {
  const base = hexToRgb(hex);
  const [h, sRaw] = rgbToHsl(base);
  const s = Math.min(Math.max(sRaw, 0.2), 0.85); // hindari abu-abu pucat dan warna neon
  const seed = hslToRgb([h, s, rgbToHsl(base)[2]]);
  if (scheme === 'light') {
    const soft = mix(seed, WHITE, 0.86);
    const lb = bg ?? LIGHT_BG;
    const primary = fit(seed, [lb.surface, lb.canvas, soft], 4.5, 'darker');
    const deep = fit(primary, [WHITE], 5, 'darker');
    const dark = fit(deep, [soft], 7, 'darker');
    const forest = hslToRgb([h, Math.min(s, 0.5), 0.2]);
    return {
      primary, 'primary-deep': deep, 'primary-dark': dark, 'primary-soft': soft, 'primary-light': soft,
      'primary-hover': dark, 'primary-press': forest, forest, 'on-primary': WHITE,
      'hero-a': mix(seed, WHITE, 0.7), 'hero-b': mix(seed, WHITE, 0.9),
      'art-1': mix(seed, WHITE, 0.72), 'art-2': mix(seed, WHITE, 0.5), 'art-3': mix(seed, WHITE, 0.2),
      'art-4': seed, 'art-5': forest, 'art-6': mix(seed, forest, 0.4), 'art-sun': mix(seed, WHITE, 0.9),
    };
  }
  const soft = hslToRgb([h, Math.min(s, 0.55), 0.18]);
  const db = bg ?? DARK_BG;
  const primary = fit(seed, [db.surface, db.canvas, soft], 4.5, 'lighter');
  const deep = fit(seed, [WHITE], 4.5, 'darker');
  const forest = hslToRgb([h, Math.min(s, 0.5), 0.2]);
  return {
    primary, 'primary-deep': deep, 'primary-dark': mix(primary, WHITE, 0.6), 'primary-soft': soft, 'primary-light': soft,
    'primary-hover': forest, 'primary-press': forest, forest, 'on-primary': WHITE,
    'hero-a': forest, 'hero-b': soft,
    'art-1': forest, 'art-2': soft, 'art-3': mix(forest, seed, 0.4), 'art-4': deep, 'art-5': db.canvas,
    'art-6': mix(forest, seed, 0.7), 'art-sun': mix(primary, WHITE, 0.6),
  };
}
export { INK };

/** Warna netral satu tema: rona (h, 0-360) dan kejenuhan dasar (s, 0-1). */
export type Neutral = { h: number; s: number };

/** Turunkan netral tema penuh (latar, permukaan, teks, garis) dari rona. Kontras dijaga oleh fit(). */
export function deriveNeutrals(n: Neutral, scheme: Scheme): AccentVars & { _bg?: never } {
  const c = (sat: number, l: number) => hslToRgb([n.h, Math.min(0.6, n.s * sat), l]);
  if (scheme === 'light') {
    const surface = WHITE, canvas = c(0.5, 0.945), sunken = c(0.4, 0.965), docBg = c(0.3, 0.985);
    const bgs = [surface, canvas, sunken];
    return {
      canvas, surface, sunken, 'neutral-soft': sunken, line: c(0.4, 0.9), 'line-strong': c(0.35, 0.82), skeleton: c(0.4, 0.89),
      control: fit(c(0.2, 0.55), [surface], 3, 'darker'), ink: c(1.2, 0.16),
      muted: fit(c(0.3, 0.45), bgs, 4.5, 'darker'), faint: fit(c(0.28, 0.5), bgs, 4.5, 'darker'),
      'doc-bg': docBg, 'doc-ink': c(0.6, 0.13), 'doc-muted': fit(c(0.3, 0.4), [docBg], 4.5, 'darker'), 'doc-line': c(0.3, 0.8),
    };
  }
  const surface = c(0.55, 0.14), canvas = c(0.6, 0.095), sunken = c(0.5, 0.18), docBg = c(0.55, 0.12);
  const bgs = [surface, canvas, sunken];
  return {
    canvas, surface, sunken, 'neutral-soft': sunken, line: c(0.45, 0.24), 'line-strong': c(0.45, 0.3), skeleton: c(0.45, 0.22),
    control: fit(c(0.3, 0.4), [surface], 3, 'lighter'), ink: c(0.3, 0.95),
    muted: fit(c(0.3, 0.7), bgs, 4.5, 'lighter'), faint: fit(c(0.3, 0.62), bgs, 4.5, 'lighter'),
    'doc-bg': docBg, 'doc-ink': c(0.3, 0.93), 'doc-muted': fit(c(0.3, 0.7), [docBg], 4.5, 'lighter'), 'doc-line': c(0.45, 0.28),
  };
}

/** Tema penuh = netral + aksen yang dihitung terhadap latar tema itu. Aksen lebih dulu supaya --primary muncul pertama. */
export function deriveTheme(hex: string, n: Neutral, scheme: Scheme): AccentVars {
  const neutrals = deriveNeutrals(n, scheme) as AccentVars;
  return { ...deriveAccent(hex, scheme, { surface: neutrals.surface, canvas: neutrals.canvas }), ...neutrals };
}
