import { describe, it, expect } from 'vitest';
import { normalizeHex, hexToRgb, contrast, deriveAccent } from '@/lib/theme/color';
import { PRESETS } from '@/lib/theme/presets';
import { sanitizePrefs, accentCss, themeCss, htmlAttrs, effectiveAccent } from '@/lib/theme/apply';
import { DEFAULT_PREFS } from '@/lib/theme/types';

describe('HEX', () => {
  it('menormalkan #abc, abcdef, huruf kecil', () => {
    expect(normalizeHex('#abc')).toBe('#AABBCC');
    expect(normalizeHex('1b7a62')).toBe('#1B7A62');
    expect(normalizeHex(' #1b7a62 ')).toBe('#1B7A62');
  });
  it('menolak nilai tidak sah', () => {
    for (const bad of ['', '#12', '#12345', '#GGGGGG', 'red', '#1234567', 'javascript:alert(1)']) expect(normalizeHex(bad)).toBeNull();
  });
  it('kontras putih-hitam = 21', () => {
    expect(contrast([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 0);
    expect(hexToRgb('#FF0000')).toEqual([255, 0, 0]);
  });
});

describe('deriveAccent menjaga kontras untuk HEX apa pun', () => {
  const samples = ['#FF0000', '#FFFF00', '#FFFFFF', '#000000', '#00FF00', '#0000FF', '#808080', '#FFD54F', '#E91E63', '#1B7A62', ...PRESETS.flatMap((p) => (p.accent ? [p.accent] : []))];
  for (const hex of samples) {
    it(`terang ${hex}`, () => {
      const v = deriveAccent(hex, 'light');
      expect(contrast(v.primary, [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v.primary, v['primary-soft'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['on-primary'], v['primary-deep'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['primary-dark'], v['primary-soft'])).toBeGreaterThanOrEqual(4.5);
    });
    it(`gelap ${hex}`, () => {
      const v = deriveAccent(hex, 'dark');
      expect(contrast(v.primary, [22, 48, 43])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v.primary, v['primary-soft'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['on-primary'], v['primary-deep'])).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe('sanitizePrefs dan CSS', () => {
  it('data rusak jatuh ke bawaan Sage', () => {
    expect(sanitizePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(sanitizePrefs({ mode: 'neon', preset: 'x', density: 'tiny', accent: 5 })).toEqual(DEFAULT_PREFS);
  });
  it('custom tanpa HEX sah kembali ke Sage; HEX dinormalkan', () => {
    expect(sanitizePrefs({ preset: 'custom', accent: 'zzz' }).preset).toBe('sage');
    expect(sanitizePrefs({ preset: 'custom', accent: '#abc' })).toMatchObject({ preset: 'custom', accent: '#AABBCC' });
  });
  it('accent diabaikan bila preset bukan custom', () => {
    expect(sanitizePrefs({ preset: 'ocean', accent: '#112233' }).accent).toBeNull();
  });
  it('Sage tidak menimpa apa pun; preset lain menghasilkan CSS tiga skema', () => {
    expect(accentCss(DEFAULT_PREFS)).toBe('');
    const css = accentCss({ ...DEFAULT_PREFS, preset: 'ocean' });
    expect(css).toContain(":root{--primary:");
    expect(css).toContain("prefers-color-scheme:dark");
    expect(css).toContain(":root[data-theme='dark']");
    expect(effectiveAccent({ ...DEFAULT_PREFS, preset: 'ocean' })).toBe('#2F6FA8');
  });
  it('htmlAttrs: system tidak memasang data-theme', () => {
    expect(htmlAttrs(DEFAULT_PREFS)).toEqual({ 'data-density': 'comfortable' });
    expect(htmlAttrs({ ...DEFAULT_PREFS, mode: 'dark', density: 'compact' })).toEqual({ 'data-theme': 'dark', 'data-density': 'compact' });
  });
});
