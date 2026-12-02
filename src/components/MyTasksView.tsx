import Link from 'next/link';
import { ErrorBanner } from '@/components/ui';
import TugasRow from '@/components/TugasRow';
import { TABS, type Bagian, type Tab } from '@/lib/tugas';

/** Tampilan "Tugas Saya" (murni tampilan: data disiapkan oleh page). */
export default function MyTasksView({ tab, bagian, aktifCount, error }: { tab: Tab; bagian: Bagian[]; aktifCount: number; error?: string }) {
  const kosong = bagian.every((b) => !b.items.length);
  return (
    <>
      <ErrorBanner msg={error} />
      <section className="rounded-3xl bg-surface p-5 shadow-card sm:p-8" aria-labelledby="judul">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 id="judul" className="text-2xl font-bold leading-7 tracking-[-0.03em] text-ink">Tugas Saya</h1>
            <p className="mt-1.5 text-xs text-faint">{aktifCount} tugas aktif</p>
          </div>
          <nav aria-label="Filter waktu" className="flex flex-wrap gap-2.5">
            {TABS.map((t) => (
              <Link key={t.key} href={`/my-tasks?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}
                className={`inline-flex h-8 items-center rounded-full px-4 text-xs transition-colors ${t.key === tab ? 'bg-primary-soft font-semibold text-primary-dark' : 'bg-sunken font-medium text-ink/70 hover:text-ink'}`}>{t.label}</Link>))}
          </nav>
        </div>
        {kosong ? (
          <p className="mt-10 rounded-2xl bg-sunken py-14 text-center text-sm text-muted">Belum ada tugas di sini.</p>
        ) : bagian.map((b, i) => (
          <section key={b.judul} className={i === 0 ? 'mt-[34px]' : 'mt-6'} aria-label={b.judul}>
            {bagian.length > 1 || b.judul.startsWith('Perlu') ? <h2 className="mb-[17px] text-[11px] font-semibold uppercase leading-none tracking-[.06em] text-faint">{b.judul}</h2> : null}
            <ul>{b.items.map((t) => <TugasRow key={t.id} t={t} />)}</ul>
          </section>))}
      </section>
    </>
  );
}