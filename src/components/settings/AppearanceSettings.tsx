'use client';
import { useState } from 'react';
import { useTheme } from '@/components/ThemeProvider';
import { PRESETS } from '@/lib/theme/presets';
import { deriveTheme, normalizeHex, rgbToHex } from '@/lib/theme/color';
import { effectiveAccent } from '@/lib/theme/apply';
import type { Density, Mode } from '@/lib/theme/types';

const MODE: { v: Mode; label: string; bg: string }[] = [
  { v: 'light', label: 'Terang', bg: 'linear-gradient(#F1F3F0,#F1F3F0)' },
  { v: 'dark', label: 'Gelap', bg: 'linear-gradient(#16302B,#16302B)' },
  { v: 'system', label: 'Ikuti perangkat', bg: 'linear-gradient(90deg,#F1F3F0 50%,#16302B 50%)' },
];
const DENSITY: { v: Density; label: string; ket: string }[] = [
  { v: 'comfortable', label: 'Nyaman', ket: 'Jarak lega, mudah disentuh' },
  { v: 'compact', label: 'Ringkas', ket: 'Lebih banyak isi per layar (perangkat dengan mouse)' },
];
// Warna cepat untuk aksen kustom. Isinya warna preset ditambah beberapa pilihan lain.
const CEPAT = ['#2F6FA8', '#B5573A', '#8A4F7D', '#52667A', '#2E7D5B', '#B08A1F', '#C0475E', '#4B5FC0'];

// Kartu pilihan: warna tetap (bukan token) supaya pratinjau tiap pilihan tidak ikut berubah saat tema berganti.
const pilih = (on: boolean) => `rounded-2xl border p-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${on ? 'border-primary-deep ring-1 ring-primary-deep' : 'border-line hover:border-line-strong'}`;

function swatchPreset(id: string) {
  const p = PRESETS.find((x) => x.id === id)!;
  if (!p.accent || !p.neutral) return { canvas: '#F1F3F0', accent: p.swatch };
  const v = deriveTheme(p.accent, p.neutral, 'light');
  return { canvas: rgbToHex(v.canvas), accent: rgbToHex(v.primary) };
}

export default function AppearanceSettings() {
  const { prefs, status, update, reset } = useTheme();
  const aktif = effectiveAccent(prefs);
  const [hex, setHex] = useState(prefs.preset === 'custom' ? prefs.accent ?? '' : '');
  const hexOk = hex === '' || normalizeHex(hex) !== null;

  function terapkanHex(v: string) {
    setHex(v);
    const n = normalizeHex(v);
    if (n) update({ preset: 'custom', accent: n });
  }
  const pesan = status === 'saving' ? 'Menyimpan…' : status === 'saved' ? 'Tersimpan dan disinkronkan ke akunmu.' : status === 'local' ? 'Berlaku di browser ini, tetapi belum bisa disimpan ke akunmu. Coba lagi nanti.' : 'Perubahan langsung diterapkan dan disimpan ke akunmu.';

  return (
    <div className="space-y-4">
      <section className="card" aria-labelledby="mode-title">
        <h2 id="mode-title" className="text-lg">Mode</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Terang, gelap, atau mengikuti pengaturan perangkat.</p>
        <div role="group" aria-labelledby="mode-title" className="grid grid-cols-3 gap-3">
          {MODE.map((m) => (
            <button key={m.v} type="button" aria-pressed={prefs.mode === m.v} onClick={() => update({ mode: m.v })} className={pilih(prefs.mode === m.v)}>
              <span aria-hidden className="mb-2 block h-12 rounded-xl border border-line" style={{ background: m.bg }} />
              <span className="block px-0.5 text-xs font-semibold text-ink">{m.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="tema-title">
        <h2 id="tema-title" className="text-lg">Tema</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Mengubah warna latar, kartu, dan aksen di seluruh aplikasi.</p>
        <div role="group" aria-labelledby="tema-title" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PRESETS.map((p) => {
            const sw = swatchPreset(p.id), on = prefs.preset === p.id;
            return (
              <button key={p.id} type="button" aria-pressed={on} onClick={() => { setHex(''); update({ preset: p.id, accent: null }); }} className={pilih(on)}>
                <span aria-hidden className="mb-2 flex h-12 items-end gap-1 rounded-xl border border-line p-1.5" style={{ background: sw.canvas }}>
                  <span className="h-full w-1/2 rounded-lg" style={{ background: '#fff' }} />
                  <span className="h-full w-1/2 rounded-lg" style={{ background: sw.accent }} />
                </span>
                <span className="block px-0.5 text-xs font-semibold text-ink">{p.label}</span>
                <span className="block px-0.5 text-xs text-muted">{p.ket}</span>
              </button>
            );
          })}
        </div>

        <details className="mt-4 rounded-2xl border border-line p-3" open={prefs.preset === 'custom'}>
          <summary className="cursor-pointer text-sm font-medium text-ink">Warna aksen kustom</summary>
          <p className="mb-3 mt-2 text-xs text-muted">Hanya mengganti warna aksen (tombol, tautan, penanda aktif). Latar mengikuti tema Sage. Teks dan tombol otomatis disesuaikan agar tetap terbaca.</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Warna cepat">
            {CEPAT.map((c) => (
              <button key={c} type="button" onClick={() => terapkanHex(c)} aria-label={`Pakai ${c}`} aria-pressed={prefs.preset === 'custom' && prefs.accent === c}
                className={`h-9 w-9 rounded-full border-2 ${prefs.preset === 'custom' && prefs.accent === c ? 'border-ink' : 'border-surface ring-1 ring-line'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`} style={{ background: c }} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="hex">Kode HEX</label>
              <input id="hex" value={hex} onChange={(e) => terapkanHex(e.target.value)} placeholder="#2F6FA8" maxLength={7} spellCheck={false} autoComplete="off"
                aria-invalid={!hexOk} aria-describedby="hex-ket" className="input w-36 font-mono" />
            </div>
            <div>
              <label className="label" htmlFor="hex-picker">Pilih warna</label>
              <input id="hex-picker" type="color" value={normalizeHex(hex) ?? aktif ?? '#1B7A62'} onChange={(e) => terapkanHex(e.target.value)} className="h-10 w-14 cursor-pointer rounded-xl border border-control bg-surface p-1" />
            </div>
          </div>
          <p id="hex-ket" className={`mt-2 text-xs ${hexOk ? 'text-muted' : 'text-bad'}`} role={hexOk ? undefined : 'alert'}>{hexOk ? 'Contoh: #2F6FA8 atau #2FA.' : 'Kode HEX tidak valid. Pakai 6 digit (#RRGGBB) atau 3 digit (#RGB).'}</p>
        </details>
      </section>

      <section className="card" aria-labelledby="pad-title">
        <h2 id="pad-title" className="text-lg">Kepadatan</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Mengatur jarak tombol, kolom isian, dan kartu. Di layar sentuh ukuran tombol tetap nyaman.</p>
        <div role="group" aria-labelledby="pad-title" className="grid gap-3 sm:grid-cols-2">
          {DENSITY.map((d) => (
            <button key={d.v} type="button" aria-pressed={prefs.density === d.v} onClick={() => update({ density: d.v })} className={pilih(prefs.density === d.v)}>
              <span className="block px-0.5 text-sm font-semibold text-ink">{d.label}</span>
              <span className="block px-0.5 text-xs text-muted">{d.ket}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="prev-title">
        <h2 id="prev-title" className="text-lg">Pratinjau</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Contoh komponen dengan pengaturan yang sedang berlaku.</p>
        <div className="rounded-2xl bg-canvas p-4">
          <div className="card !p-4">
            <p className="text-sm font-semibold text-ink">Susun aset UI level 2</p>
            <p className="mt-0.5 text-xs text-muted">Deadline 24 Des, project Nerd Punch</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="badge bg-primary-soft text-primary-dark">Dikerjakan</span>
              <span className="badge bg-info-soft text-info">Review</span>
              <span className="badge bg-warn-soft text-warn">Revisi</span>
              <span className="badge bg-bad-soft text-bad">Terlambat</span>
              <span className="badge bg-ok-soft text-ok">Selesai</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full w-3/5 rounded-full bg-primary" /></div>
            <label className="label mt-3" htmlFor="prev-input">Catatan untuk reviewer</label>
            <input id="prev-input" className="input" placeholder="Tulis catatan…" />
            <div className="mt-3 flex gap-2"><button type="button" className="btn btn-primary">Kirim untuk review</button><button type="button" className="btn">Batal</button></div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-sm text-muted">{pesan}</p>
        <button type="button" onClick={() => { setHex(''); reset(); }} className="btn">Kembalikan ke bawaan</button>
      </div>
    </div>
  );
}
