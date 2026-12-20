import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { contrast, type RGB } from '@/lib/theme/color';

const css = readFileSync('src/app/globals.css', 'utf8');
// Ambil isi satu blok berdasarkan pembukanya, lalu baca "--nama: R G B".
function block(start: string): string {
  const i = css.indexOf(start); expect(i).toBeGreaterThan(-1);
  let d = 0, j = css.indexOf('{', i);
  const from = j;
  for (; j < css.length; j++) { if (css[j] === '{') d++; if (css[j] === '}' && --d === 0) break; }
  return css.slice(from + 1, j);
}
function vars(body: string): Record<string, RGB> {
  const out: Record<string, RGB> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)) out[m[1]] = [+m[2], +m[3], +m[4]];
  return out;
}
const light = vars(block(':root {'));
const darkManual = vars(block(":root[data-theme='dark']"));
const darkAuto = vars(block("@media (prefers-color-scheme: dark)"));

describe('Sage tokens', () => {
  it('gelap otomatis dan gelap manual identik (tidak boleh menyimpang)', () => {
    expect(darkAuto).toEqual(darkManual);
  });
  const pairs: [string, string][] = [
    ['ink', 'surface'], ['ink', 'canvas'], ['muted', 'surface'], ['muted', 'canvas'], ['muted', 'sunken'], ['faint', 'surface'],
    ['primary', 'surface'], ['primary', 'canvas'], ['primary', 'primary-light'], ['primary-dark', 'primary-soft'],
    ['ok', 'ok-soft'], ['warn', 'warn-soft'], ['bad', 'bad-soft'], ['info', 'info-soft'],
  ];
  for (const [name, set] of [['terang', light], ['gelap', darkManual]] as const) {
    for (const [fg, bg] of pairs) {
      it(`${name}: ${fg} di atas ${bg} ≥ 4,5`, () => {
        expect(set[fg], fg).toBeDefined(); expect(set[bg], bg).toBeDefined();
        expect(contrast(set[fg], set[bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${name}: tombol primer (on-primary di atas primary-deep) ≥ 4,5`, () => {
      expect(contrast(set['on-primary'], set['primary-deep'])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: batas kolom isian (control) ≥ 3 terhadap surface`, () => {
      expect(contrast(set['control'], set['surface'])).toBeGreaterThanOrEqual(3);
    });
  }
});
