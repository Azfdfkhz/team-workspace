import Link from 'next/link';
import Icon from '@/components/Icon';
import { ErrorBanner } from '@/components/ui';
import TugasRow from '@/components/TugasRow';
import { TABS, type Bagian, type Ringkasan, type Tab } from '@/lib/tugas';

const KARTU: { key: keyof Ringkasan; label: string; cls: string }[] = [
  { key: 'aktif', label: 'Tugas aktif', cls: 'text-ink' }, { key: 'telat', label: 'Terlambat', cls: 'text-bad' },
  { key: 'revisi', label: 'Perlu revisi', cls: 'text-warn' }, { key: 'review', label: 'Menunggu review', cls: 'text-info' },
];

/** Tampilan "Tugas Saya" (murni tampilan: data disiapkan oleh page). */
export default function MyTasksView({ tab, bagian, ringkasan, error }: { tab: Tab; bagian: Bagian[]; ringkasan: Ringkasan; error?: string }) {
  const kosong = bagian.every((b) => !b.items.length);
  return (
    <>
      <ErrorBanner msg={error} />
      <section className="rounded-3xl bg-surface p-5 shadow-card sm:p-8" aria-labelledby="judul">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 id="judul" className="text-2xl font-bold leading-7 tracking-[-0.03em] text-ink">Tugas Saya</h1>
            <p className="mt-1.5 text-xs text-faint">{ringkasan.aktif} tugas aktif</p>
          </div>
          <nav aria-label="Filter waktu" className="flex flex-wrap gap-2.5">
            {TABS.map((t) => (
              <Link key={t.key} href={`/my-tasks?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}
                className={`inline-flex h-8 items-center rounded-full px-4 text-xs transition-colors ${t.key === tab ? 'bg-primary-soft font-semibold text-primary-dark' : 'bg-sunken font-medium text-ink/70 hover:text-ink'}`}>{t.label}</Link>))}
          </nav>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {KARTU.map((k) => (
            <div key={k.key} className="rounded-2xl bg-sunken px-4 py-3">
              <dd className={`text-2xl font-bold leading-none tracking-tight ${ringkasan[k.key] ? k.cls : 'text-faint'}`}>{ringkasan[k.key]}</dd>
              <dt className="mt-1.5 text-xs text-muted">{k.label}</dt>
            </div>))}
        </dl>
        {kosong ? (
          <div className="mt-8 rounded-2xl bg-sunken py-14 text-center">
            <p className="text-sm text-muted">{tab === 'selesai' ? 'Belum ada tugas yang selesai.' : 'Tidak ada tugas di tab ini.'}</p>
            {tab !== 'selesai' && tab !== 'semua' && ringkasan.aktif > 0 && <Link href="/my-tasks?tab=semua" className="mt-3 inline-block text-sm font-medium text-primary-dark hover:underline">Lihat semua {ringkasan.aktif} tugas aktif<Icon name="arrow" className="ml-1 inline h-4 w-4 align-[-3px]" /></Link>}
          </div>
        ) : bagian.map((b, i) => (
          <section key={b.judul} className={i === 0 ? 'mt-7' : 'mt-6'} aria-label={b.judul}>
            {bagian.length > 1 || b.judul.startsWith('Perlu') ? <h2 className="mb-[17px] text-[11px] font-semibold uppercase leading-none tracking-[.06em] text-faint">{b.judul}</h2> : null}
            <ul>{b.items.map((t) => <TugasRow key={t.id} t={t} />)}</ul>
          </section>))}
      </section>
    </>
  );
}