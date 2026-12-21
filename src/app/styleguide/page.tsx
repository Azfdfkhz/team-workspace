import { notFound } from 'next/navigation';
import Avatar, { AvatarMore } from '@/components/Avatar';
import CheckMark from '@/components/CheckMark';
import { ListHeader, StatusBadge } from '@/components/ui';

// Halaman acuan Phase 01 untuk mencocokkan token dengan lembar desain. Hanya aktif saat pengembangan.
export const dynamic = 'force-dynamic';

const SAGE = [['50', '#F1F4EC'], ['100', '#E2E9DA'], ['200', '#CCD7C1'], ['300', '#AFBF9F'], ['400', '#8FA37D'], ['500', '#6F865F'], ['600', '#566C49'], ['700', '#43563A'], ['800', '#32422C'], ['900', '#222E1F']];
const PERAN = ['canvas', 'surface', 'sunken', 'primary-soft', 'primary-deep', 'forest', 'ink', 'muted', 'faint', 'line', 'primary', 'line-strong', 'control'];
const SKALA: [string, string, string][] = [
  ['Display', 'font-serif text-display', 'Selamat pagi'], ['Judul 1', 'font-serif text-h1', 'Tugas minggu ini'], ['Judul 2', 'font-serif text-h2', 'Menunggu review Anda'],
  ['Judul 3', 'font-serif text-h3 font-medium', 'Kampanye awal tahun'], ['Judul 4', 'text-h4 font-semibold', 'Daftar periksa tugas'],
  ['Pengantar', 'font-serif text-lead italic', 'Empat tugas selesai, dua menunggu keputusan Anda.'], ['Isi besar', 'text-lg', 'Susun brief kampanye dan kirim ke tim desain.'],
  ['Isi', 'text-base', 'Lampirkan dokumen pendukung dan tautan spreadsheet.'], ['Kecil', 'text-sm', 'Diperbarui 2 jam lalu oleh Rani'], ['Keterangan', 'text-xs font-medium', 'Dibuat 12 Des 2026'],
];

export default function Styleguide() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto max-w-[1064px] px-6 py-12">
      <header className="mb-12"><h1 className="page-title">Fondasi desain</h1><p className="page-sub">Ruang kerja tim yang terasa seperti terbitan yang dirapikan, bukan panel admin.</p></header>

      <section className="mb-12"><h2 className="section-title mb-4">Skala Sage</h2>
        <div className="grid grid-cols-10 overflow-hidden rounded">{SAGE.map(([n, h]) => <div key={n} className="h-24 p-2 text-xs" style={{ background: h, color: +n >= 500 ? '#fff' : '#1A2118' }}>{n}<br />{h}</div>)}</div>
        <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-7">{PERAN.map((r) => <div key={r} className="text-xs"><div className={`h-10 rounded border border-line`} style={{ background: `rgb(var(--${r}))` }} /><span className="text-muted">{r}</span></div>)}</div>
      </section>

      <section className="mb-12"><h2 className="section-title mb-4">Tipografi</h2>
        {SKALA.map(([n, c, t]) => <div key={n} className="grid grid-cols-[110px_1fr] items-baseline gap-4 border-b border-line py-3"><span className="text-xs text-faint">{n}</span><span className={c}>{t}</span></div>)}
        <div className="mt-6 flex gap-10">{[['12', 'tugas aktif'], ['4,5', 'jam fokus hari ini'], ['86%', 'selesai tepat waktu']].map(([a, b]) => <div key={b}><div className="stat-number">{a}</div><div className="text-sm text-muted">{b}</div></div>)}</div>
      </section>

      <section className="mb-12"><h2 className="section-title mb-4">Tombol</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary">Buat tugas</button><button className="btn btn-primary" disabled>Buat tugas</button>
          <button className="btn">Simpan draf</button><button className="btn btn-ghost">Lihat semua</button><button className="btn btn-danger">Hapus tugas</button>
          <button className="btn btn-primary btn-sm">Kecil 32</button><button className="btn btn-primary">Sedang 40</button><button className="btn btn-primary btn-lg">Besar 48</button>
        </div>
      </section>

      <section className="mb-12 grid gap-6 sm:grid-cols-3"><div className="sm:col-span-3"><h2 className="section-title">Kolom isian</h2></div>
        <div><label className="label" htmlFor="a">Judul tugas</label><input id="a" className="input" placeholder="Tulis judul singkat" /><p className="field-hint">Maksimal 80 karakter</p></div>
        <div><label className="label" htmlFor="b">Judul tugas</label><input id="b" className="input" defaultValue="Brief kampanye awal tahun" autoFocus /><p className="field-hint">Sedang diisi</p></div>
        <div><label className="label" htmlFor="c">Tautan spreadsheet</label><input id="c" className="input" aria-invalid="true" defaultValue="docs.google.com/spre" /><p className="field-error">Tautan belum lengkap. Salin tautan penuh dari Google Sheets.</p></div>
      </section>

      <section className="mb-12 grid gap-8 sm:grid-cols-2">
        <div><h2 className="section-title-sm mb-3">Lencana status</h2><div className="flex flex-wrap gap-2">{['not_started', 'in_progress', 'in_review', 'completed', 'revision'].map((s) => <StatusBadge key={s} s={s} />)}</div></div>
        <div><h2 className="section-title-sm mb-3">Avatar</h2><div className="flex items-center gap-3"><Avatar name="Rani A" size="sm" /><Avatar name="Rani A" /><Avatar name="Rani A" size="lg" /><AvatarMore n={3} /></div></div>
        <div><h2 className="section-title-sm mb-3">Kotak centang</h2><div className="flex gap-6 text-sm"><span className="flex items-center gap-2"><CheckMark on={false} />Belum</span><span className="flex items-center gap-2"><CheckMark on />Selesai</span><span className="flex items-center gap-2"><CheckMark on="mixed" />Sebagian</span></div></div>
      </section>

      <section><ListHeader title="Tugas hari ini" count="4 dari 6 selesai" href="#" />
        <ul>{[['Susun brief kampanye awal tahun', 'Kampanye Q1', '24 Des', 'in_review', false], ['Revisi poster peluncuran', 'Peluncuran', '23 Des', 'revision', false], ['Rapikan folder aset Drive', 'Operasional', '20 Des', 'completed', true]].map(([t, p, d, s, done]) => (
          <li key={t as string} className="flex items-center gap-4 border-b border-line py-4"><CheckMark on={done as boolean} /><span className={`flex-1 text-base font-medium ${done ? 'text-faint line-through' : ''}`}>{t}</span><span className="w-32 text-sm text-muted">{p}</span><span className="num w-16 text-sm text-muted">{d}</span><StatusBadge s={s as string} /></li>))}</ul>
      </section>
    </main>
  );
}
