import { colorFor } from '@/lib/activity';
import type { BatangData } from '@/lib/insights';

/** Diagram batang fokus (Riwayat Waktu): satu batang per hari/jam, tersusun per warna project. Tanpa JS; nilai tersedia juga sebagai teks. */
export default function BatangFokus({ data, tinggi = 212, rapat = false, ringkasan }: { data: BatangData[]; tinggi?: number; rapat?: boolean; ringkasan: string }) {
  const maks = Math.max(1, ...data.map((b) => b.total));
  return (
    <div role="img" aria-label={ringkasan} className={`flex items-end ${rapat ? 'gap-1' : 'gap-3 sm:gap-7'}`} style={{ minHeight: tinggi + 56 }}>
      {data.map((b) => {
        const h = b.total ? Math.max(8, Math.round((b.total / maks) * tinggi)) : 0;
        return (
          <div key={b.key} className="flex min-w-0 flex-1 flex-col justify-end" title={`${b.label} · ${b.sub}`}>
            <div className="flex flex-col-reverse overflow-hidden rounded-t-[3px]" style={{ height: h }}>
              {b.segmen.map((s) => <span key={s.id ?? s.nama} style={{ height: `${(s.detik / b.total) * 100}%`, background: s.id ? colorFor(s.id) : 'rgb(var(--control))' }} />)}
            </div>
            <div className="border-t border-line-strong pt-2.5 text-center">
              {!b.total && !rapat && <span className="-mt-7 mb-2 block text-xs text-faint">tidak ada catatan</span>}
              <span className="block truncate text-sm text-muted">{b.label}</span>
              {!rapat && <span className="block truncate text-sm font-medium text-ink">{b.total ? b.sub : '—'}</span>}
            </div>
          </div>);
      })}
    </div>);
}
