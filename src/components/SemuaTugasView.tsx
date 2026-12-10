import Link from 'next/link';
import type { ReactNode } from 'react';
import Icon from '@/components/Icon';
import Avatar from '@/components/Avatar';
import TugasRow from '@/components/TugasRow';
import { ErrorBanner, StatusBadge, SuccessBanner, STATUS } from '@/components/ui';
import { dueDay, type Tugas } from '@/lib/tugas';
import { colorFor } from '@/lib/activity';

export type KartuTugas = Tugas & { pic: string[] };
export type Chip = { label: string; href: string; active: boolean };
export type Kolom = { status: string; statuses: string[] };
export type ProjectChip = { id: string; label: string; count: number; href: string; active: boolean };

const chipCls = (on: boolean) => `inline-flex h-8 items-center whitespace-nowrap rounded-full px-4 text-xs transition-colors ${on ? 'bg-primary-soft font-semibold text-primary-dark' : 'bg-sunken font-medium text-ink/70 hover:text-ink'}`;

function Kartu({ t }: { t: KartuTugas }) {
  return (
    <li>
      <Link href={`/tasks/${t.id}`} className="block rounded-2xl bg-surface p-3.5 shadow-card transition-shadow hover:shadow-[0_2px_4px_rgb(22_48_43/0.06),0_10px_24px_rgb(22_48_43/0.08)]">
        <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${t.project_name ? 'bg-sunken text-ink/80' : 'border border-dashed border-line-strong text-faint'}`}>
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.project_name ? colorFor(t.project_id) : 'transparent' }} />
          <span className="truncate">{t.project_name ?? 'Tanpa project'}</span></span>
        <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-ink">{t.title}</p>
        {t.due_at && <p className="mt-1.5 text-xs text-faint">{dueDay(t.due_at)}</p>}
        {t.pic.length > 0 && <div className="mt-3 flex -space-x-2">
          {t.pic.slice(0, 3).map((n, i) => <Avatar key={i} name={n} size="sm" className="ring-2 ring-surface" />)}
          {t.pic.length > 3 && <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-sunken text-xs font-semibold text-muted ring-2 ring-surface">+{t.pic.length - 3}</span>}
        </div>}
      </Link>
    </li>
  );
}

/** Tampilan "Semua Tugas": kartu judul + chip + papan 5 kolom (atau daftar). Panel filter lengkap dikirim sebagai `panel`. */
export default function SemuaTugasView({ total, totalAll, chips, projects, panel, view, tugas, kolom, error, notice }: {
  total: number; totalAll?: number; chips: Chip[]; projects: ProjectChip[]; panel: ReactNode; view: 'board' | 'list'; tugas: KartuTugas[]; kolom: Kolom[]; error?: string; notice?: string;
}) {
  return (
    <>
      <ErrorBanner msg={error} />
      <SuccessBanner msg={notice} />
      <section className="rounded-3xl bg-surface p-5 shadow-card sm:px-8 sm:py-6" aria-labelledby="judul">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 id="judul" className="page-title">Semua Tugas</h1>
            <p className="page-sub !mt-1.5 !text-xs">{totalAll != null && totalAll > total ? `Menampilkan ${total} dari ${totalAll} tugas — persempit dengan filter untuk melihat sisanya` : `${total} tugas`}</p>
          </div>
          <nav aria-label="Filter cepat" className="relative flex flex-wrap items-center gap-2">
            {chips.map((c) => <Link key={c.label} href={c.href} aria-current={c.active ? 'true' : undefined} className={chipCls(c.active)}>{c.label}</Link>)}
            <details className="group">
              <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink hover:bg-sunken [&::-webkit-details-marker]:hidden">
                <Icon name="filter" className="h-4 w-4" />Filter</summary>
              <div className="absolute right-0 top-10 z-10 w-[min(92vw,680px)] rounded-3xl border border-line bg-surface p-5 shadow-[0_12px_40px_rgb(22_48_43/0.14)]">{panel}</div>
            </details>
          </nav>
        </div>
        {projects.length > 0 && (
          <nav aria-label="Filter project" className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-line/70 pt-4">
            <span className="shrink-0 text-xs font-medium text-muted">Project</span>
            {projects.map((p) => (
              <Link key={p.id || 'semua'} href={p.href} aria-current={p.active ? 'true' : undefined} className={`${chipCls(p.active)} shrink-0 gap-1.5`}>
                {p.id && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: colorFor(p.id) }} />}{p.label}
                <span className="text-xs opacity-70">{p.count}</span></Link>))}
          </nav>)}
      </section>

      {!tugas.length ? (
        <div className="mt-4 rounded-3xl bg-surface px-5 py-16 text-center shadow-card"><p className="text-sm text-muted">Tidak ada tugas yang cocok dengan filter ini.</p><Link href="/tasks" className="btn btn-sm mt-4">Hapus semua filter</Link></div>
      ) : view === 'list' ? (
        <section className="mt-4 rounded-3xl bg-surface px-5 py-2 shadow-card sm:px-8" aria-label="Daftar tugas">
          <ul>{tugas.map((t) => <TugasRow key={t.id} t={t} kembali="/tasks" />)}</ul>
        </section>
      ) : (
        <div className="mt-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto pb-2 sm:snap-none" tabIndex={0} role="region" aria-label="Papan tugas, geser ke samping untuk melihat kolom lain">
          {kolom.map((k) => {
            const isi = tugas.filter((t) => k.statuses.includes(t.status));
            return (
              <section key={k.status} aria-label={`Kolom ${STATUS[k.status]?.label ?? k.status}, ${isi.length} tugas`} className="w-[78vw] max-w-[300px] shrink-0 snap-start rounded-3xl bg-sunken p-3 sm:w-auto sm:min-w-[170px] sm:max-w-none sm:flex-1 sm:basis-0">
                <div className="mb-3 flex items-center justify-between px-1.5 pt-1"><StatusBadge s={k.status} /><span className="text-xs font-medium text-muted">{isi.length}</span></div>
                <ul className="space-y-3">{isi.map((t) => <Kartu key={t.id} t={t} />)}</ul>
              </section>);
          })}
        </div>
      )}
    </>
  );
}