import type { CSSProperties, ReactNode } from 'react';

// Kerangka loading. Setiap kerangka memakai kelas pembungkus yang SAMA dengan kartu aslinya (radius, padding,
// bayangan, grid), sehingga bentuknya persis dan tidak ada loncatan tata letak saat data datang.
// Denyut dimatikan bagi pengguna yang mengurangi animasi.
const DENYUT = 'animate-pulse motion-reduce:animate-none';

/** Garis teks abu-abu. Atur ukuran lewat className (mis. "h-4 w-40"). */
export const Bar = ({ className = '' }: { className?: string }) => <div aria-hidden className={`${DENYUT} rounded-md bg-skeleton ${className}`} />;
/** Kotak/pil/lingkaran abu-abu yang lebih lembut. */
export const Block = ({ className = '' }: { className?: string }) => <div aria-hidden className={`${DENYUT} bg-skeleton/60 ${className}`} />;
/** Pembungkus kartu: isi className dengan kelas kartu aslinya (mis. "rounded-[28px] bg-surface p-6 shadow-card"). */
export const Box = ({ className = '', style, children }: { className?: string; style?: CSSProperties; children?: ReactNode }) => (
  <div aria-hidden className={className} style={style}>{children}</div>
);
/** Kartu standar aplikasi (`.card`): rounded-3xl + garis + bayangan + p-5. */
export const Card = ({ className = '', children }: { className?: string; children?: ReactNode }) => <div aria-hidden className={`card ${className}`}>{children}</div>;
/** Pembungkus: pembaca layar mengumumkan "Memuat halaman…" sekali. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Memuat halaman…</span>
      {children}
    </div>
  );
}
/** Pil filter (chip) setinggi chip asli (h-8). */
export const Pil = ({ w = 'w-20' }: { w?: string }) => <Block className={`h-8 rounded-full ${w}`} />;
/** Satu baris tugas, sama dengan TugasRow: cincin 20px · judul + meta · lencana · tombol. */
export const BarisTugas = () => (
  <div className="flex items-center gap-x-3.5 border-t border-line/70 py-3.5">
    <Block className="h-5 w-5 shrink-0 rounded-full" />
    <div className="min-w-0 flex-1 pb-1.5"><Bar className="h-4 w-3/5" /><Bar className="mt-[5px] h-3 w-2/5" /></div>
    <div className="flex shrink-0 items-center gap-3.5"><Block className="hidden h-6 w-20 rounded-full sm:block" /><Block className="h-9 w-16 rounded-[10px] sm:h-7" /></div>
  </div>
);
/** Judul halaman standar (PageHeader). */
export const KepalaHalaman = ({ sub = true, aksi = false }: { sub?: boolean; aksi?: boolean }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-4 md:mb-8">
    <div className="min-w-0"><Bar className="h-8 w-44 md:h-9" />{sub && <Bar className="mt-2.5 h-4 w-72 max-w-full" />}</div>
    {aksi && <Block className="h-10 w-36 rounded-xl" />}
  </div>
);
