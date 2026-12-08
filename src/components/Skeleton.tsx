import type { ReactNode } from 'react';

// Kerangka loading. Bentuknya meniru halaman aslinya (kartu putih + bayangan yang sama, grid kolom yang sama),
// supaya saat data datang tidak ada loncatan tata letak. Denyut dimatikan bagi pengguna yang mengurangi animasi.
const DENYUT = 'animate-pulse motion-reduce:animate-none';

/** Garis/teks abu-abu. Atur ukuran lewat className (mis. "h-4 w-40"). */
export const Bar = ({ className = '' }: { className?: string }) => <div aria-hidden className={`${DENYUT} rounded-md bg-skeleton ${className}`} />;
/** Kotak/pil/lingkaran abu-abu yang lebih lembut. */
export const Block = ({ className = '' }: { className?: string }) => <div aria-hidden className={`${DENYUT} bg-skeleton/60 ${className}`} />;
/** Kartu putih seperti kartu asli halaman. */
export const Panel = ({ className = '', children }: { className?: string; children?: ReactNode }) => (
  <div aria-hidden className={`rounded-3xl bg-surface p-5 shadow-card sm:p-6 ${className}`}>{children}</div>
);
/** Pembungkus: pembaca layar mengumumkan "Memuat halaman…" sekali. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Memuat halaman…</span>
      {children}
    </div>
  );
}
/** Satu baris tugas: lingkaran status · judul + keterangan · lencana · tombol. */
export const BarisTugas = () => (
  <div className="flex items-center gap-3.5 border-t border-line/70 py-3.5 first:border-t-0">
    <Block className="h-5 w-5 shrink-0 rounded-full" />
    <div className="min-w-0 flex-1 space-y-2"><Bar className="h-4 w-3/5" /><Bar className="h-3 w-2/5" /></div>
    <Block className="hidden h-6 w-20 rounded-full sm:block" />
    <Block className="h-8 w-20 rounded-[10px]" />
  </div>
);
/** Pil filter. */
export const Pil = ({ w = 'w-20' }: { w?: string }) => <Block className={`h-8 rounded-full ${w}`} />;
