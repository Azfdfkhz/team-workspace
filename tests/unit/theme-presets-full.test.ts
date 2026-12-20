import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { contrast, deriveTheme, type RGB, type Scheme } from '@/lib/theme/color';
import { PRESETS } from '@/lib/theme/presets';
import { themeCss } from '@/lib/theme/apply';
import { DEFAULT_PREFS } from '@/lib/theme/types';

const css = readFileSync('src/app/globals.css', 'utf8');
function block(start: string): string {
  const i = css.indexOf(start); let d = 0, j = css.indexOf('{', i); const from = j;
  for (; j < css.length; j++) { if (css[j] === '{') d++; if (css[j] === '}' && --d === 0) break; }
  return css.slice(from + 1, j);
}
function vars(body: string): Record<string, RGB> {
  const out: Record<string, RGB> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)) out[m[1]] = [+m[2], +m[3], +m[4]];
  return out;
}
const base: Record<Scheme, Record<string, RGB>> = { light: vars(block(':root {')), dark: vars(block(":root[data-theme='dark']")) };

const full = PRESETS.filter((p) => p.accent && p.neutral);
const pairs: [string, string, number][] = [
  ['ink', 'surface', 4.5], ['ink', 'canvas', 4.5], ['ink', 'sunken', 4.5],
  ['muted', 'surface', 4.5], ['muted', 'canvas', 4.5], ['muted', 'sunken', 4.5],
  ['faint', 'surface', 4.5], ['faint', 'canvas', 4.5], ['faint', 'sunken', 4.5],
  ['control', 'surface', 3], ['primary', 'surface', 4.5], ['primary', 'canvas', 4.5], ['primary', 'primary-light', 4.5],
  ['primary-dark', 'primary-soft', 4.5], ['on-primary', 'primary-deep', 4.5],
  ['ok', 'surface', 4.5], ['warn', 'surface', 4.5], ['bad', 'surface', 4.5], ['info', 'surface', 4.5],
  ['ok', 'canvas', 4.5], ['warn', 'canvas', 4.5], ['bad', 'canvas', 4.5], ['info', 'canvas', 4.5],
  ['ok', 'sunken', 4.5], ['warn', 'sunken', 4.5], ['bad', 'sunken', 4.5], ['info', 'sunken', 4.5],
  ['doc-ink', 'doc-bg', 7], ['doc-muted', 'doc-bg', 4.5],
];

describe('tema penuh', () => {
  it('ada 4 tema penuh selain Sage', () => expect(full.map((p) => p.id)).toEqual(['ocean', 'terracotta', 'plum', 'slate']));
  for (const p of full) for (const scheme of ['light', 'dark'] as const) {
    const set = { ...base[scheme], ...deriveTheme(p.accent!, p.neutral!, scheme) };
    for (const [fg, bg, min] of pairs) {
      it(`${p.id} ${scheme}: ${fg} di atas ${bg} ≥ ${min}`, () => {
        expect(set[fg], fg).toBeDefined(); expect(set[bg], bg).toBeDefined();
        expect(contrast(set[fg], set[bg])).toBeGreaterThanOrEqual(min);
      });
    }
  }
  it('latar tiap tema penuh berbeda dari Sage dan satu sama lain', () => {
    const canv = full.map((p) => deriveTheme(p.accent!, p.neutral!, 'light').canvas.join());
    expect(new Set([...canv, base.light.canvas.join()]).size).toBe(5);
  });
  it('themeCss: Sage kosong, preset penuh memuat netral, custom hanya aksen', () => {
    expect(themeCss(DEFAULT_PREFS)).toBe('');
    expect(themeCss({ ...DEFAULT_PREFS, preset: 'terracotta' })).toContain('--canvas:');
    const custom = themeCss({ ...DEFAULT_PREFS, preset: 'custom', accent: '#2F6FA8' });
    expect(custom).toContain('--primary:'); expect(custom).not.toContain('--canvas:');
  });
});
