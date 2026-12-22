import Link from 'next/link';
import Icon from '@/components/Icon';
import PendingButton from '@/components/PendingButton';
import { colorFor } from '@/lib/activity';
import { jedaTimer, mulaiSesi, selesaikanTugas } from '@/app/(workspace)/time/actions';
import { ChipFokus, JamStopwatch } from './FokusKlien';

export type TugasPilihan = { id: string; judul: string; project: string | null; projectId: string | null };
type Props = {
  tugas: TugasPilihan; lain: TugasPilihan[];
  /** Awal sesi fokus yang berjalan, null bila diam. */
  since: string | null;
  /** Detik fokus tugas ini hari ini dari sesi yang sudah selesai. */
  sebelumnya: number; back: string;
};

const tombolPil = 'inline-flex h-12 items-center justify-center rounded-full border-[1.5px] border-white/35 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-wait';
const bulat = 'flex h-[88px] w-[88px] items-center justify-center rounded-full bg-white text-primary-deep transition-transform hover:scale-[1.03] disabled:cursor-wait';

/** Kartu Fokus: stopwatch yang menghitung naik mengikuti lama kerja pengguna. */
export default function FokusKartu({ tugas, lain, since, sebelumnya, back }: Props) {
  const berjalan = !!since;
  const mulai = (task = tugas.id) => mulaiSesi.bind(null, task, back, 'focus');

  return (
    <section id="fokus-kartu" aria-label="Stopwatch fokus" className="relative isolate flex min-h-[560px] flex-col overflow-hidden rounded-[28px] bg-primary-deep px-5 py-8 text-white sm:px-10">

      <details className="relative mx-auto mt-8 max-w-full">
        <summary className="flex min-h-12 max-w-full cursor-pointer list-none items-center gap-3 rounded-full border-[1.5px] border-white/35 px-5 text-base font-medium text-white hover:bg-white/10 [&::-webkit-details-marker]:hidden">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tugas.projectId ? colorFor(tugas.projectId) : 'rgb(255 255 255 / .6)', boxShadow: '0 0 0 2px rgb(255 255 255 / .6)' }} />
          <span className="truncate">{tugas.judul}</span>
          {lain.length > 0 && <Icon name="chevron" className="h-4 w-4 shrink-0" />}
        </summary>
        {lain.length > 0 && (
          <div className="absolute left-1/2 z-10 mt-2 w-[min(90vw,420px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface p-2 text-ink shadow-pop">
            <p className="px-3 pb-2 pt-1 text-xs text-muted">{berjalan ? 'Pindah ke tugas lain akan menghentikan timer yang berjalan.' : 'Pilih tugas yang akan difokuskan.'}</p>
            <ul className="max-h-72 overflow-y-auto">
              {lain.map((t) => {
                const isi = <><span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: colorFor(t.projectId) }} /><span className="min-w-0"><span className="block truncate text-sm font-medium">{t.judul}</span>{t.project && <span className="block truncate text-xs text-muted">{t.project}</span>}</span></>;
                const row = 'flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-sunken';
                return <li key={t.id}>{berjalan ? <form action={mulai(t.id)}><PendingButton className={row}>{isi}</PendingButton></form> : <Link href={`/focus?task=${t.id}`} className={row}>{isi}</Link>}</li>;
              })}
            </ul>
          </div>)}
      </details>

      <JamStopwatch since={since} sebelumnya={sebelumnya} />

      <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
        <form action={selesaikanTugas.bind(null, tugas.id)}><PendingButton pendingText="Menyimpan…" className={tombolPil} title="Hentikan stopwatch dan buka tugas untuk dikirim ke review">Selesaikan tugas</PendingButton></form>
        {berjalan
          ? <form action={jedaTimer.bind(null, back)}><PendingButton aria-label="Jeda stopwatch" className={bulat}><Icon name="pause" className="h-9 w-9 fill-current" /></PendingButton></form>
          : <form action={mulai()}><PendingButton aria-label={sebelumnya ? 'Lanjutkan fokus' : 'Mulai fokus'} className={bulat}><Icon name="play" className="ml-1 h-9 w-9 fill-current" /></PendingButton></form>}
      </div>

      <ChipFokus targetId="fokus-kartu" />
    </section>);
}
