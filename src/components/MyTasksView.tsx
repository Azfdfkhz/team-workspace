import Link from 'next/link';
import BarisTugas from '@/components/BarisTugas';
import { ErrorBanner, PageHero } from '@/components/ui';
import { STATUS_TABS, type Beban, type Kelompok, type PerProject, type StatusTab } from '@/lib/tugas-saya';

/** Tampilan "Tugas Saya" (murni tampilan: data disiapkan oleh page). */
export default function MyTasksView({ tab, jumlahTab, kelompok, beban, project, tanggal, ringkasan, bisaBuat, error }: {
  tab: StatusTab; jumlahTab: Record<StatusTab, number>; kelompok: Kelompok[]; beban: Beban; project: PerProject[];
  tanggal: string; ringkasan: string; bisaBuat: boolean; error?: string;
}) {
  const maks = Math.max(1, ...beban.jumlah);
  return (
    <>
      <ErrorBanner msg={error} />
      <PageHero id="judul" eyebrow={tanggal} title="Tugas saya" lead={ringkasan}
        action={bisaBuat ? <Link href="/tasks/new" className="btn btn-primary btn-lg">Buat tugas</Link> : undefined} />

      <nav aria-label="Filter status" className="mb-10 flex items-baseline justify-between gap-6 border-b border-line">
        <ul className="flex gap-7 overflow-x-auto">
          {STATUS_TABS.map((t) => (
            <li key={t.key} className="shrink-0">
              <Link href={t.key === 'semua' ? '/my-tasks' : `/my-tasks?status=${t.key}`} aria-current={t.key === tab ? 'page' : undefined}
                className={`-mb-px inline-block whitespace-nowrap border-b-2 pb-3 text-base transition-colors ${t.key === tab ? 'border-ink font-semibold text-ink' : 'border-transparent font-medium text-muted hover:text-ink'}`}>
                {t.label} <span className="num text-sm font-normal text-faint">{jumlahTab[t.key]}</span></Link>
            </li>))}
        </ul>
        <span className="hidden shrink-0 pb-3 text-sm text-faint md:block">Urutkan: tenggat terdekat</span>
      </nav>

      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-x-20">
        <div className="min-w-0 space-y-12">
          {!kelompok.length ? (
            <div className="border-y border-line py-14 text-center">
              <p className="text-base text-muted">{tab === 'selesai' ? 'Belum ada tugas yang selesai.' : tab === 'semua' ? 'Tidak ada tugas aktif.' : 'Tidak ada tugas di tab ini.'}</p>
              {tab !== 'semua' && tab !== 'selesai' && jumlahTab.semua > 0 && <Link href="/my-tasks" className="mt-3 inline-block text-sm font-medium text-primary-dark underline underline-offset-4">Lihat semua {jumlahTab.semua} tugas aktif</Link>}
            </div>
          ) : kelompok.map((k) => (
            <section key={k.judul} aria-labelledby={`k-${k.judul}`}>
              <div className="flex items-baseline gap-4 border-b border-ink pb-3">
                <h2 id={`k-${k.judul}`} className="section-title">{k.judul}</h2>
                <span className="num text-sm text-faint">{k.items.length} tugas</span>
              </div>
              <ul>{k.items.map((t) => <BarisTugas key={t.id} t={t} />)}</ul>
            </section>))}
        </div>

        <aside className="space-y-12" aria-label="Ringkasan pekan">
          <section aria-labelledby="h-beban">
            <h2 id="h-beban" className="section-title border-b border-ink pb-3">Beban pekan ini</h2>
            <div className="mt-6 flex h-36 items-end gap-3" role="img" aria-label={`Jumlah tenggat per hari: ${beban.label.map((l, i) => `${l} ${beban.jumlah[i]}`).join(', ')}`}>
              {beban.jumlah.map((n, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
                  <div className={`w-full rounded-t ${i === beban.hariIni ? 'bg-primary-deep' : 'bg-primary-soft'}`} style={{ height: `${Math.max(n ? 12 : 4, (n / maks) * 100)}%` }} />
                </div>))}
            </div>
            <div className="mt-2 flex gap-3" aria-hidden>{beban.label.map((l, i) => <span key={l} className={`flex-1 text-center text-xs ${i === beban.hariIni ? 'font-semibold text-ink' : 'text-faint'}`}>{l}</span>)}</div>
            <p className="mt-5 text-base leading-6 text-muted">{beban.ringkasan}</p>
          </section>

          {project.length > 0 && (
            <section aria-labelledby="h-project">
              <h2 id="h-project" className="section-title border-b border-ink pb-3">Per project</h2>
              <ul>
                {project.map((p) => (
                  <li key={p.id} className="border-b border-line py-4">
                    <div className="flex items-baseline justify-between gap-3 text-base"><span className="min-w-0 truncate font-medium text-ink">{p.nama}</span><span className="num text-muted">{p.total}</span></div>
                    <div className="mt-2 h-0.5 bg-line" role="progressbar" aria-label={`${p.selesai} dari ${p.total} tugas ${p.nama} selesai`} aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.selesai}>
                      <div className="h-full bg-primary-deep" style={{ width: `${(p.selesai / p.total) * 100}%` }} /></div>
                  </li>))}
              </ul>
            </section>)}
        </aside>
      </div>
    </>
  );
}
