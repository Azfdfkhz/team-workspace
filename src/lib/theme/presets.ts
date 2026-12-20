// Preset tema. "sage" memakai palet bawaan di globals.css (tidak ada penimpaan).
// Preset lain adalah tema PENUH: aksen + netral (latar, permukaan, teks, garis) dari rona `neutral`.
import type { Neutral } from './color';
export type Preset = { id: string; label: string; ket: string; accent: string | null; neutral: Neutral | null; swatch: string };
export const PRESETS: Preset[] = [
  { id: 'sage', label: 'Sage', ket: 'Hijau sage lembut (bawaan)', accent: null, neutral: null, swatch: '#1B7A62' },
  { id: 'ocean', label: 'Ocean', ket: 'Biru laut, latar sejuk', accent: '#2F6FA8', neutral: { h: 208, s: 0.22 }, swatch: '#2F6FA8' },
  { id: 'terracotta', label: 'Terracotta', ket: 'Tanah liat, latar krem hangat', accent: '#B5573A', neutral: { h: 28, s: 0.3 }, swatch: '#B5573A' },
  { id: 'plum', label: 'Plum', ket: 'Ungu plum, latar keunguan lembut', accent: '#8A4F7D', neutral: { h: 318, s: 0.14 }, swatch: '#8A4F7D' },
  { id: 'slate', label: 'Slate', ket: 'Abu kebiruan, netral dan tenang', accent: '#52667A', neutral: { h: 212, s: 0.1 }, swatch: '#52667A' },
];
export const getPreset = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];
