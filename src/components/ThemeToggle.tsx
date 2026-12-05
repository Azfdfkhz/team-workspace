'use client';
import { useEffect, useState } from 'react';

type Pilihan = 'system' | 'light' | 'dark';

// Pratinjau kecil tiap tema. Warna tetap (bukan token) supaya kartu "Gelap" tetap gelap di mode terang.
const DAFTAR: { nilai: Pilihan; label: string; pratinjau: string }[] = [
  { nilai: 'light', label: 'Terang', pratinjau: 'linear-gradient(#F1F3F0,#F1F3F0)' },
  { nilai: 'dark', label: 'Gelap', pratinjau: 'linear-gradient(#16302B,#16302B)' },
  { nilai: 'system', label: 'Ikuti perangkat', pratinjau: 'linear-gradient(90deg,#F1F3F0 50%,#16302B 50%)' },
];

// Tiga kartu pilihan tema. Pilihan disimpan di browser (localStorage) pengguna sendiri, bukan di database.
export default function ThemeToggle() {
  const [pilih, setPilih] = useState<Pilihan>('system');

  useEffect(() => {
    try {
      const t = localStorage.getItem('tema');
      if (t === 'light' || t === 'dark') setPilih(t);
    } catch { /* browser memblokir penyimpanan: tetap "Ikuti perangkat" */ }
  }, []);

  function ubah(nilai: Pilihan) {
    setPilih(nilai);
    const root = document.documentElement;
    try {
      if (nilai === 'system') { localStorage.removeItem('tema'); root.removeAttribute('data-theme'); }
      else { localStorage.setItem('tema', nilai); root.setAttribute('data-theme', nilai); }
    } catch {
      // Penyimpanan diblokir: tema tetap berubah untuk sesi ini saja.
      if (nilai === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', nilai);
    }
  }

  return (
    <div role="group" aria-label="Tema tampilan" className="grid grid-cols-3 gap-3">
      {DAFTAR.map((d) => {
        const on = pilih === d.nilai;
        return (
          <button key={d.nilai} type="button" onClick={() => ubah(d.nilai)} aria-pressed={on}
            className={`rounded-2xl border p-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${on ? 'border-primary-deep ring-1 ring-primary-deep' : 'border-line hover:border-line-strong'}`}>
            <span aria-hidden className="mb-2 block h-12 rounded-xl border border-line" style={{ background: d.pratinjau }} />
            <span className="block px-0.5 text-xs font-semibold text-ink">{d.label}</span>
          </button>
        );
      })}
    </div>
  );
}
