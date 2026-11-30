'use client';
import { useEffect, useState } from 'react';

type Pilihan = 'system' | 'light' | 'dark';

const DAFTAR: { nilai: Pilihan; label: string }[] = [
  { nilai: 'system', label: 'Otomatis' },
  { nilai: 'light', label: 'Terang' },
  { nilai: 'dark', label: 'Gelap' },
];

// Tiga tombol kecil untuk memilih tema. Pilihan disimpan di browser
// (localStorage) pengguna sendiri, bukan di database.
export default function ThemeToggle() {
  const [pilih, setPilih] = useState<Pilihan>('system');

  // Saat halaman pertama tampil, baca pilihan yang pernah disimpan.
  useEffect(() => {
    try {
      const t = localStorage.getItem('tema');
      if (t === 'light' || t === 'dark') setPilih(t);
    } catch {
      /* browser memblokir penyimpanan: abaikan, tetap "Otomatis" */
    }
  }, []);

  function ubah(nilai: Pilihan) {
    setPilih(nilai);
    const root = document.documentElement;
    try {
      if (nilai === 'system') {
        localStorage.removeItem('tema');
        root.removeAttribute('data-theme');
      } else {
        localStorage.setItem('tema', nilai);
        root.setAttribute('data-theme', nilai);
      }
    } catch {
      // Penyimpanan diblokir: tema tetap berubah untuk sesi ini saja.
      if (nilai === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', nilai);
    }
  }

  return (
    <div role="group" aria-label="Tema tampilan" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-sunken p-1">
      {DAFTAR.map((d) => (
        <button
          key={d.nilai}
          type="button"
          onClick={() => ubah(d.nilai)}
          aria-pressed={pilih === d.nilai}
          className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
            pilih === d.nilai ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
          }`}
        >
          {d.label}
        </button>
      ))}
    </div>
  );
}