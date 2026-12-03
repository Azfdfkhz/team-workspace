import type { Config } from 'tailwindcss';

// Membuat nama warna Tailwind yang membaca variabel CSS di globals.css.
// "<alpha-value>" membuat varian transparan (mis. bg-skeleton/60) tetap jalan.
const w = (nama: string) => `rgb(var(--${nama}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: w('canvas'),             // latar halaman
        surface: w('surface'),           // latar kartu, tombol, kolom isian
        sunken: w('sunken'),             // latar hover / area tersier
        ink: w('ink'),                   // teks utama
        muted: w('muted'),               // teks pendukung
        line: w('line'),                 // garis tipis
        'line-strong': w('line-strong'), // garis saat di-hover
        primary: w('primary'),
        'primary-hover': w('primary-hover'),
        'primary-press': w('primary-press'),
        'primary-light': w('primary-light'),
        'on-primary': w('on-primary'),   // warna teks di atas tombol utama
        ok: w('ok'),
        warn: w('warn'),
        bad: w('bad'),
        'ok-soft': w('ok-soft'),
        'warn-soft': w('warn-soft'),
        'bad-soft': w('bad-soft'),
        'bad-line': w('bad-line'),
        'neutral-soft': w('neutral-soft'),
        skeleton: w('skeleton'),
        blue: w('blue'), 'blue-soft': w('blue-soft'),          // lencana DOC, folder biru
        purple: w('purple'), 'purple-soft': w('purple-soft'),  // folder ungu
        indigo: w('indigo'), 'indigo-soft': w('indigo-soft'),  // chip jenis dokumen, status Progres
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / 0.04)',
      },
    },
  },
} satisfies Config;