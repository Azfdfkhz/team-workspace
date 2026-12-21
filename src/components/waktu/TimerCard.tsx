import Link from 'next/link';
import Icon from '@/components/Icon';
import TimerKontrol from './TimerKontrol';
import LiveClock from './LiveClock';
import type { TimerState } from '@/lib/waktu-data';
import { jam, type Hari } from '@/lib/waktu';

/** Kartu timer besar (Dashboard & halaman Focus): tugas yang sedang/akan dikerjakan, jam hitung-maju, tombol kendali. Tanpa batas waktu, tanpa target. */
export default function TimerCard({ s, back }: { s: TimerState; back: string }) {
  if (!s.tugas) return (
    <section className="flex min-h-[200px] flex-col justify-center rounded-3xl bg-surface p-6 border border-line md:p-8" aria-label="Timer fokus">
      <p className="text-lg font-semibold text-ink">Belum ada tugas untuk difokuskan</p>
      <p className="mt-1 text-sm leading-6 text-muted">Saat ada tugas yang ditugaskan kepadamu, kamu bisa mulai mencatat waktu kerjanya di sini.</p>
      <Link href="/my-tasks?tab=semua" className="mt-4 text-sm font-semibold text-primary-dark hover:underline">Buka Tugas Saya<Icon name="arrow" className="ml-1 inline h-4 w-4 align-[-3px]" /></Link>
    </section>);
  const { tugas, aktif } = s; const istirahat = aktif?.kind === 'break';
  const badge = aktif ? (istirahat ? 'Sedang istirahat' : 'Sedang dikerjakan') : s.dijeda ? 'Dijeda' : 'Siap dimulai';
  return (
    <section className="rounded-3xl bg-surface p-6 border border-line md:p-8" aria-label="Timer fokus">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <div className="min-w-0">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${aktif ? (istirahat ? 'bg-warn-soft text-warn' : 'bg-primary-soft text-primary-dark') : 'bg-sunken text-muted'}`}>
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{badge}</span>
          <h2 className="mt-3 max-w-[28ch] !text-2xl !font-bold leading-snug text-ink"><Link href={`/tasks/${tugas.id}`} className="hover:underline">{tugas.judul}</Link></h2>
          {tugas.project && <p className="mt-1 text-sm text-muted">{tugas.project}</p>}
        </div>
        <div className="text-right">
          <LiveClock base={istirahat ? 0 : s.fokusTotal} since={aktif?.started_at ?? null} className="text-5xl text-ink md:text-6xl" />
          <p className="mt-2 text-xs text-muted">
            {aktif ? (istirahat ? `Istirahat berjalan · fokus di tugas ini ${jam(s.fokusTotal)}` : 'Durasi tercatat · tidak ada batas waktu') : s.fokusTotal ? 'Total fokus di tugas ini' : 'Belum ada waktu tercatat'}</p>
        </div>
      </div>
      <div className="mt-6">
        <TimerKontrol aktif={aktif ? { task_id: tugas.id, kind: aktif.kind } : null} taskId={tugas.id} back={back} labelMulai={s.dijeda ? 'Lanjutkan' : 'Mulai fokus'} />
      </div>
    </section>);
}

/** Ringkasan "Fokus hari ini" + batang mini 5 hari terakhir (hari ini paling gelap). */
export function FokusHariIni({ hari }: { hari: Hari[] }) {
  const hariIni = hari[hari.length - 1]; const maks = Math.max(1, ...hari.map((h) => h.fokus));
  return (
    <section className="rounded-3xl bg-surface p-6 border border-line" aria-label="Fokus hari ini">
      <p className="text-sm font-medium text-muted">Fokus hari ini</p>
      <p className="mt-2 text-4xl font-bold tracking-tight text-ink">{jam(hariIni.fokus)}</p>
      <p className="mt-3 text-sm text-muted">Istirahat {jam(hariIni.istirahat)} · {hariIni.sesi} sesi</p>
      <div className="mt-5 flex h-14 items-end justify-between gap-2" role="img" aria-label={`Fokus ${hari.length} hari terakhir: ${hari.map((h) => jam(h.fokus)).join(', ')}`}>
        {hari.map((h, i) => (
          <span key={h.key} className={`w-full rounded-xl ${i === hari.length - 1 ? 'bg-primary-deep' : 'bg-primary/30'}`} style={{ height: `${Math.max(8, Math.round((h.fokus / maks) * 56))}px`, opacity: h.fokus ? 1 : 0.5 }} />))}
      </div>
    </section>);
}
