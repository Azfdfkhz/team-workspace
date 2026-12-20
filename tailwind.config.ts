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
        'doc-bg': w('doc-bg'), 'doc-ink': w('doc-ink'), 'doc-muted': w('doc-muted'), 'doc-line': w('doc-line'), 'doc-link': w('doc-link'),   // kertas baca Dokumen
        muted: w('muted'),               // teks pendukung
        line: w('line'),                 // garis tipis
        'line-strong': w('line-strong'), // garis saat di-hover
        control: w('control'),           // batas kolom isian dan saklar (kontras ≥3:1)
        primary: w('primary'),
        'primary-deep': w('primary-deep'),   // tombol utama (#1D735A)
        'primary-dark': w('primary-dark'),   // teks menu aktif / hover tombol
        'primary-soft': w('primary-soft'),   // latar menu aktif, chip aktif
        forest: w('forest'),
        'hero-a': w('hero-a'),
        'hero-b': w('hero-b'),
        info: w('info'),
        'info-soft': w('info-soft'),
        faint: w('faint'),                   // label bagian, placeholder, subjudul
        peach: w('peach'),
        'peach-ink': w('peach-ink'),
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
      // Poppins berbadan tinggi: tinggi baris bawaan Tailwind (xs 16px, sm 20px) terasa rapat.
      // Nilai di bawah memberi napas ~1,5× tanpa mengubah ukuran huruf.
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.125rem' }],
        sm: ['0.875rem', { lineHeight: '1.375rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
      },
      fontFamily: { sans: ['var(--font-poppins)', 'Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: {
        card: '0 1px 2px rgb(22 48 43 / 0.04), 0 6px 20px rgb(22 48 43 / 0.04)',
      },
    },
  },
} satisfies Config;