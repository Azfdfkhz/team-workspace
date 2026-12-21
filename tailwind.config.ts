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
      // Skala tipe Phase 01 (ukuran / tinggi baris / jarak huruf). Di bawah 14px hanya untuk keterangan.
      // Newsreader (serif) = suara: judul, angka besar, kutipan. Geist (sans) = kerja: menu, tombol, isian, tabel, isi.
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1.125rem' }],            // Keterangan 12/18
        sm: ['0.875rem', { lineHeight: '1.375rem' }],           // Kecil / Label 14/22 · 14/20
        base: ['1rem', { lineHeight: '1.625rem' }],             // Isi 16/26
        lg: ['1.125rem', { lineHeight: '1.875rem' }],           // Isi besar 18/30
        lead: ['1.5rem', { lineHeight: '2.25rem' }],            // Pengantar 24/36 (serif italic)
        h4: ['1.25rem', { lineHeight: '1.75rem' }],             // Judul 4 20/28 (Geist 600)
        h3: ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.01em' }],   // Judul 3 28/34
        h2: ['2.5rem', { lineHeight: '2.875rem', letterSpacing: '-0.015em' }],   // Judul 2 40/46
        h1: ['3.5rem', { lineHeight: '3.875rem', letterSpacing: '-0.02em' }],    // Judul 1 56/62
        display: ['5.5rem', { lineHeight: '5.75rem', letterSpacing: '-0.025em' }], // Display 88/92
      },
      fontFamily: {
        sans: ['"Geist Variable"', 'Geist', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Newsreader Variable"', 'Newsreader', 'Georgia', 'ui-serif', 'serif'],
      },
      // Radius: 0 tabel/garis · 4 tombol/isian · 8 menu/popover · 12 dialog · penuh avatar/lencana.
      // Nama lama dipetakan ke skala ini supaya halaman lama ikut rapi tanpa diubah satu per satu.
      borderRadius: {
        none: '0', sm: '4px', DEFAULT: '4px', md: '4px', lg: '8px', xl: '4px', '2xl': '8px', '3xl': '8px',
        dialog: '12px', full: '9999px',
      },
      // Sudut tipis + garis tipis menggantikan bayangan. Bayangan hanya untuk yang melayang (menu, dialog).
      boxShadow: {
        card: 'none',
        pop: '0 8px 24px rgb(26 33 24 / 0.10), 0 1px 2px rgb(26 33 24 / 0.06)',
      },
    },
  },
} satisfies Config;