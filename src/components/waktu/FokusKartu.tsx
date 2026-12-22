import Link from 'next/link';
import Icon from '@/components/Icon';
import PendingButton from '@/components/PendingButton';
import { colorFor } from '@/lib/activity';
import { DURASI_BLOK, SIKLUS, type JenisBlok } from '@/lib/waktu';
import { jedaTimer, mulaiSesi, selesaikanTugas } from '@/app/(workspace)/time/actions';
import { ChipFokus, JamHitungMundur } from './FokusKlien';

export type TugasPilihan = { id: string; judul: string; project: string | null; projectId: string | null };
export type Berjalan = { jenis: JenisBlok; since: string; rencana: number };
type Props = {
  tugas: TugasPilihan; lain: TugasPilihan[]; berjalan: Berjalan | null; mode: JenisBlok;
  /** Sisa blok bila fokus sebelumnya dijeda (detik), selain itu null. */
  sisaJeda: number | null; blokSelesai: number; back: string;
};

const TAB: { k: JenisBlok; label: string }[] = [
  { k: 'focus', label: 'Fokus' }, { k: 'break', label: 'Istirahat' }, { k: 'long', label: 'Istirahat panjang' }];
const NAMA: Record<JenisBlok, string> = { focus: 'Fokus', break: 'Istirahat', long: 'Istirahat panjang' };
const tombolPil = 'inline-flex h-12 items-center justify-center rounded-full border-[1.5px] border-white/35 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-wait';

/** Kartu timer hijau gelap halaman Fokus (desain Phase 05): tab blok, tugas, jam hitung-mundur, kendali. Semua tombol adalah form + server action. */
export default function FokusKartu({ tugas, lain, berjalan, mode, sisaJeda, blokSelesai, back }: Props) {
  const aktifMode = berjalan?.jenis ?? mode;
  const posisi = blokSelesai % SIKLUS; const sesiKe = posisi + 1;
  const berikutnyaIstirahat: JenisBlok = posisi + 1 >= SIKLUS ? 'long' : 'break';
  const href = (m: JenisBlok, task = tugas.id) => `/focus?mode=${m}&task=${task}`;
  const rencana = berjalan?.rencana ?? DURASI_BLOK[aktifMode];
  const diam = aktifMode === 'focus' && sisaJeda ? sisaJeda : DURASI_BLOK[aktifMode];
  const mulai = (jenis: JenisBlok, task = tugas.id) => mulaiSesi.bind(null, task, back, jenis);
  const keterangan = aktifMode === 'focus' ? `Sesi ${sesiKe} dari ${SIKLUS}` : `${NAMA[aktifMode]} · ${blokSelesai} sesi fokus selesai`;
  const lewati = berjalan ? (aktifMode === 'focus' ? mulai(berikutnyaIstirahat) : mulai('focus')) : null;
  const lewatiLabel = berjalan ? (aktifMode === 'focus' ? `Lewati ke ${berikutnyaIstirahat === 'long' ? 'istirahat panjang' : 'istirahat'}` : 'Lewati ke fokus') : 'Lewati';

  return (
    <section id="fokus-kartu" aria-label="Timer fokus" className="relative isolate flex min-h-[640px] flex-col overflow-hidden rounded-[28px] bg-primary-deep px-5 pb-8 pt-8 text-white sm:px-10 lg:min-h-[720px] lg:py-10">
      <span aria-hidden className="pointer-events-none absolute -right-24 -top-28 -z-10 h-[420px] w-[420px] rounded-full bg-white/[0.06]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-40 -left-32 -z-10 h-[420px] w-[420px] rounded-full bg-black/[0.12]" />

      <div className="mx-auto flex max-w-full flex-wrap justify-center gap-1 rounded-full bg-black/15 p-1" role="tablist" aria-label="Jenis blok">
        {TAB.map(({ k, label }) => {
          const cls = `inline-flex h-11 items-center rounded-full px-3.5 text-sm font-medium transition-colors sm:px-5 sm:text-base ${k === aktifMode ? 'bg-white text-ink' : 'text-white/80 hover:text-white'}`;
          const teks = `${label} · ${DURASI_BLOK[k] / 60}`;
          if (k === aktifMode) return <span key={k} role="tab" aria-selected className={cls}>{teks}</span>;
          if (berjalan) return <form key={k} action={mulai(k)}><PendingButton role="tab" aria-selected={false} className={cls}>{teks}</PendingButton></form>;
          return <Link key={k} href={href(k)} role="tab" aria-selected={false} className={cls}>{teks}</Link>;
        })}
      </div>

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
                return <li key={t.id}>{berjalan ? <form action={mulai('focus', t.id)}><PendingButton className={row}>{isi}</PendingButton></form> : <Link href={href(mode, t.id)} className={row}>{isi}</Link>}</li>;
              })}
            </ul>
          </div>)}
      </details>

      <JamHitungMundur since={berjalan?.since ?? null} rencana={rencana} diam={diam} label={tugas.judul} keterangan={berjalan ? keterangan : sisaJeda && aktifMode === 'focus' ? `${keterangan} · dijeda` : `${keterangan} · siap dimulai`} />

      <div className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
        <form action={selesaikanTugas.bind(null, tugas.id)}><PendingButton pendingText="Menyimpan…" className={tombolPil} title="Hentikan timer dan buka tugas untuk dikirim ke review">Selesaikan tugas</PendingButton></form>
        {berjalan
          ? <form action={jedaTimer.bind(null, back)}><PendingButton aria-label="Jeda timer" className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-white text-ink transition-transform hover:scale-[1.03] disabled:cursor-wait"><Icon name="pause" className="h-9 w-9 fill-current" /></PendingButton></form>
          : <form action={mulai(aktifMode)}><PendingButton aria-label={aktifMode === 'focus' ? (sisaJeda ? 'Lanjutkan fokus' : 'Mulai fokus') : `Mulai ${NAMA[aktifMode].toLowerCase()}`} className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-white text-ink transition-transform hover:scale-[1.03] disabled:cursor-wait"><Icon name="play" className="ml-1 h-9 w-9 fill-current" /></PendingButton></form>}
        {lewati
          ? <form action={lewati}><PendingButton className={tombolPil} title={lewatiLabel}>Lewati</PendingButton></form>
          : <Link href={href(aktifMode === 'focus' ? berikutnyaIstirahat : 'focus')} className={tombolPil}>Lewati</Link>}
      </div>

      <div className="mt-6 flex justify-center gap-2" role="img" aria-label={`Sesi ${sesiKe} dari ${SIKLUS}`}>
        {Array.from({ length: SIKLUS }, (_, i) => <span key={i} className={`h-1 w-[52px] rounded-full ${i <= posisi ? 'bg-white' : 'bg-white/30'}`} />)}
      </div>

      <ChipFokus targetId="fokus-kartu" />
    </section>);
}
