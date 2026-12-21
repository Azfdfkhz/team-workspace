import Link from 'next/link';
import type { ReactNode } from 'react';
import Avatar, { AvatarMore } from '@/components/Avatar';
import BarisTugas from '@/components/BarisTugas';
import { ErrorBanner, PageHero, STATUS, SuccessBanner } from '@/components/ui';
import { colorFor } from '@/lib/activity';
import { tanggalBaris } from '@/lib/tugas-saya';
import type { Tugas } from '@/lib/tugas';

export type KartuTugas = Tugas & { pic: string[] };
export type Chip = { label: string; href: string; active: boolean };
export type Kolom = { status: string; statuses: string[] };
export type ProjectChip = { id: string; label: string; count: number; href: string; active: boolean };

/** Garis atas kolom = penanda status (hanya makna, bukan hiasan). */
const GARIS: Record<string, string> = { todo: 'border-line-strong', in_progress: 'border-info', in_review: 'border-warn', revision: 'border-bad', completed: 'border-primary', cancelled: 'border-faint' };
const BATAS_KARTU = 4;

const chipCls = (on: boolean) => `inline-flex h-11 items-center whitespace-nowrap rounded-full px-5 text-sm transition-colors ${on ? 'bg-primary-deep font-semibold text-on-primary' : 'bg-sunken font-medium text-muted hover:text-ink'}`;

function Kartu({ t }: { t: KartuTugas }) {
  const selesai = t.status === 'completed';
  const telat = !selesai && t.status !== 'cancelled' && !!t.due_at && new Date(t.due_at).getTime() < Date.now();
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/tasks/${t.id}`} className="block py-4 transition-colors hover:bg-sunken/60">
        <span className="flex items-center gap-2 text-sm text-muted">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.project_name ? colorFor(t.project_id) : 'transparent', border: t.project_name ? undefined : '1px dashed rgb(var(--line-strong))' }} />
          <span className="truncate">{t.project_name ?? 'Tanpa project'}</span></span>
        <p className={`mt-2 line-clamp-3 text-base font-medium leading-6 ${selesai ? 'text-faint' : 'text-ink'}`}>{t.title}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className={`num text-sm ${telat ? 'text-bad' : 'text-muted'}`}>{t.due_at ? tanggalBaris(t.due_at, { gayaKartu: true }) : 'Tanpa tenggat'}</span>
          {t.pic.length > 0 && <span className="flex -space-x-1.5" aria-label={`PIC: ${t.pic.join(', ')}`}>
            {t.pic.slice(0, 3).map((n, i) => <Avatar key={i} name={n} size="sm" className="ring-2 ring-canvas" />)}
            {t.pic.length > 3 && <AvatarMore n={t.pic.length - 3} className="ring-2 ring-canvas" />}</span>}
        </div>
      </Link>
    </li>
  );
}

/** Tampilan "Semua Tugas": judul editorial, chip filter, tab project, papan 5 kolom (atau daftar). Panel filter lengkap dikirim sebagai `panel`. */
export default function SemuaTugasView({ eyebrow, lead, bisaBuat, total, totalAll, chips, projects, panel, view, viewHref, tugas, kolom, error, notice }: {
  eyebrow: string; lead: string; bisaBuat: boolean; total: number; totalAll?: number; chips: Chip[]; projects: ProjectChip[]; panel: ReactNode;
  view: 'board' | 'list'; viewHref: { board: string; list: string }; tugas: KartuTugas[]; kolom: Kolom[]; error?: string; notice?: string;
}) {
  const seg = (on: boolean) => `inline-flex h-12 items-center px-5 text-base transition-colors ${on ? 'bg-primary-soft font-semibold text-ink' : 'bg-surface font-medium text-muted hover:text-ink'}`;
  return (
    <>
      <ErrorBanner msg={error} />
      <SuccessBanner msg={notice} />
      <PageHero id="judul" eyebrow={eyebrow} title="Semua tugas" lead={lead}
        action={<>
          <div role="group" aria-label="Tampilan" className="inline-flex overflow-hidden rounded border border-line-strong">
            <Link href={viewHref.board} aria-current={view === 'board' ? 'true' : undefined} className={seg(view === 'board')}>Papan</Link>
            <Link href={viewHref.list} aria-current={view === 'list' ? 'true' : undefined} className={seg(view === 'list')}>Daftar</Link>
          </div>
          {bisaBuat && <Link href="/tasks/new" className="btn btn-primary btn-lg">Buat tugas</Link>}
        </>} />

      <div className="relative flex flex-wrap items-center justify-between gap-3 pb-6">
        <nav aria-label="Filter cepat" className="flex flex-wrap items-center gap-2.5">
          {chips.map((c) => <Link key={c.label} href={c.href} aria-current={c.active ? 'true' : undefined} className={chipCls(c.active)}>{c.label}</Link>)}
        </nav>
        <details className="group">
          <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">Filter lanjutan</summary>
          <div className="absolute right-0 top-14 z-20 w-[min(92vw,680px)] rounded-dialog border border-line bg-surface p-5 shadow-pop">{panel}</div>
        </details>
      </div>

      {projects.length > 0 && (
        <nav aria-label="Filter project" className="mb-10 flex items-center gap-7 overflow-x-auto border-y border-line">
          <span className="shrink-0 text-base text-faint">Project</span>
          {projects.map((p) => (
            <Link key={p.id || 'semua'} href={p.href} aria-current={p.active ? 'true' : undefined}
              className={`-my-px inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 py-4 text-base transition-colors ${p.active ? 'border-ink font-semibold text-ink' : 'border-transparent font-medium text-muted hover:text-ink'}`}>
              {p.id && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: colorFor(p.id) }} />}{p.label}
              <span className="num text-sm font-normal text-faint">{p.count}</span></Link>))}
        </nav>)}
      {totalAll != null && totalAll > total && <p className="mb-6 text-sm text-muted">Menampilkan {total} dari {totalAll} tugas — persempit dengan filter untuk melihat sisanya.</p>}

      {!tugas.length ? (
        <div className="border-y border-line py-16 text-center"><p className="text-base text-muted">Tidak ada tugas yang cocok dengan filter ini.</p><Link href="/tasks" className="btn btn-sm mt-4">Hapus semua filter</Link></div>
      ) : view === 'list' ? (
        <section aria-label="Daftar tugas"><ul className="border-t border-ink">{tugas.map((t) => <BarisTugas key={t.id} t={t} />)}</ul></section>
      ) : (
        <div className="flex snap-x snap-mandatory items-start gap-x-8 overflow-x-auto pb-4 sm:snap-none" tabIndex={0} role="region" aria-label="Papan tugas, geser ke samping untuk melihat kolom lain">
          {kolom.map((k) => {
            const isi = tugas.filter((t) => k.statuses.includes(t.status));
            const label = STATUS[k.status]?.label ?? k.status;
            return (
              <section key={k.status} aria-label={`Kolom ${label}, ${isi.length} tugas`} className="w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:min-w-[170px] sm:max-w-none sm:flex-1 sm:basis-0">
                <div className={`flex items-baseline justify-between border-t-[3px] pb-3 pt-4 ${GARIS[k.status] ?? 'border-line-strong'}`}>
                  <h2 className="section-title-sm">{label}</h2><span className="num text-sm text-muted">{isi.length}</span></div>
                <ul className="border-t border-line">
                  {isi.slice(0, BATAS_KARTU).map((t) => <Kartu key={t.id} t={t} />)}
                </ul>
                {isi.length > BATAS_KARTU && (
                  <details className="group">
                    <ul className="border-t border-line">{isi.slice(BATAS_KARTU).map((t) => <Kartu key={t.id} t={t} />)}</ul>
                    <summary className="cursor-pointer list-none border-t border-line py-4 text-sm font-medium text-primary-dark underline underline-offset-4 hover:text-forest [&::-webkit-details-marker]:hidden">
                      <span className="group-open:hidden">Lihat {isi.length - BATAS_KARTU} lainnya</span><span className="hidden group-open:inline">Ringkas</span></summary>
                  </details>)}
              </section>);
          })}
        </div>
      )}
    </>
  );
}
