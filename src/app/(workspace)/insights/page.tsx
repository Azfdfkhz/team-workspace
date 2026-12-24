import Link from 'next/link';
import { requireMember, isMgr } from '@/lib/auth/session';
import { ErrorBanner } from '@/components/ui';
import { GrafikArea, PembagianWaktu, PetaPanas } from '@/components/insights/Grafik';
import { sesiRentang, tugasSaya, tugasTim } from '@/lib/waktu-data';
import { batasIso, perHari, statistik, detik, type Sesi } from '@/lib/waktu';
import {
  PERIODE_INSIGHTS, bandingPersen, bandingSelisih, jamDesimal, labelRentangPendek, metrikTugas, periodeInsights, perProject, petaFokus, rentangHari, ringkasSeri, seriFokus,
  subJudul, susunNarasi, terlambatPerProject, kata, type Delta,
} from '@/lib/insights';

const H2 = 'font-serif text-[28px] font-normal leading-[34px] tracking-[-0.01em] text-ink';
const SUB = 'mt-1.5 text-base text-muted';
const KARTU = 'rounded-[20px] border border-line bg-surface p-5 sm:p-7';
const seg = (aktif: boolean) => `inline-flex h-11 items-center rounded-full px-5 text-base font-medium transition-colors ${aktif ? 'bg-surface text-ink' : 'text-muted hover:text-ink'}`;

function Kpi({ besar, satuan, label, delta }: { besar: string; satuan?: string; label: string; delta: { d: Delta; teks: string } | null }) {
  const nada = !delta ? '' : delta.d.arah === 'naik' ? 'text-ok' : delta.d.arah === 'turun' ? 'text-warn' : 'text-muted';
  return (
    <div className="min-w-0 px-0 py-5 sm:px-6 sm:first:pl-0 lg:[&:not(:first-child)]:border-l lg:border-line">
      <p className="num font-serif text-[56px] font-normal leading-[1.05] tracking-[-0.02em] text-ink sm:text-[64px]">{besar}{satuan && <span className="ml-1.5 align-baseline text-xl text-muted">{satuan}</span>}</p>
      <p className="mt-2 text-lg text-ink">{label}</p>
      {delta && <p className={`mt-2 text-sm font-medium ${nada}`}>{delta.d.arah === 'naik' ? '▲ ' : delta.d.arah === 'turun' ? '▼ ' : ''}{delta.teks}</p>}
    </div>);
}
const teksDelta = (d: Delta, satuan: string, pembanding: string): { d: Delta; teks: string } => ({ d,
  teks: d.arah === 'belum' ? 'Belum ada pembanding' : d.arah === 'sama' ? `Sama seperti ${pembanding}` : `${d.nilai}${satuan} dari ${pembanding}` });

/** Insights (desain Phase 05): judul otomatis dari pola, KPI vs periode sebelumnya, jam fokus per pekan, peta panas, pembagian waktu. Hanya deskriptif — tanpa peringkat atau target. */
export default async function Insights(
  props: { searchParams: Promise<{ r?: string; v?: string; error?: string }> }
) {
  const searchParams = await props.searchParams;
  const { sb, user, member } = await requireMember();
  const r = periodeInsights(searchParams.r);const mgr = isMgr(member.role as string);const tim = mgr && searchParams.v === 'tim';
  const rg = rentangHari(PERIODE_INSIGHTS.find((x) => x.key === r)!.hari);const label = `${rg.hari} hari terakhir`;const pembanding = `${rg.hari} hari sebelumnya`;
  const href = (rr: string, v = tim ? 'tim' : '') => `/insights?r=${rr}${v ? `&v=${v}` : ''}`;
  const kepala = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-base text-muted">{label} · {labelRentangPendek(rg.dari, rg.sampai)}</p><h1 className="page-title">Insights</h1></div>
      <div className="flex flex-wrap items-center gap-3">
        {mgr && <nav aria-label="Cakupan" className="flex gap-1 rounded-full bg-sunken p-1.5"><Link href={href(r, '')} aria-current={!tim ? 'page' : undefined} className={seg(!tim)}>Saya</Link><Link href={href(r, 'tim')} aria-current={tim ? 'page' : undefined} className={seg(tim)}>Tim</Link></nav>}
        <nav aria-label="Rentang" className="flex gap-1 rounded-full bg-sunken p-1.5">{PERIODE_INSIGHTS.map((x) => <Link key={x.key} href={href(x.key)} aria-current={x.key === r ? 'page' : undefined} className={seg(x.key === r)}>{x.label}</Link>)}</nav>
        {!tim && <a href={`/insights/export?r=${r}`} download className="inline-flex h-11 items-center rounded-full border border-line-strong bg-surface px-5 text-base font-semibold text-ink hover:bg-sunken">Ekspor CSV</a>}
      </div>
    </div>);

  if (tim) return <TimView kepala={kepala} sb={sb} rg={rg} pembanding={pembanding} error={searchParams.error} />;

  const { dariIso, sampaiIso } = batasIso(rg.dari, rg.sampai);const prev = batasIso(rg.prevDari, rg.prevSampai);
  const [sesi, sesiLalu, tugas] = await Promise.all([sesiRentang(sb, dariIso, sampaiIso), sesiRentang(sb, prev.dariIso, prev.sampaiIso), tugasSaya(sb, user.id)]);
  const now = Date.now();const hari = perHari(sesi, rg.dari, rg.sampai, now);const st = statistik(hari);const stLalu = statistik(perHari(sesiLalu, rg.prevDari, rg.prevSampai, now));
  const mt = metrikTugas(tugas, rg.dari, rg.sampai, now);const mtLalu = metrikTugas(tugas, rg.prevDari, rg.prevSampai, now);
  const timer = (x: Sesi[]) => x.filter((s) => s.kind === 'focus' && s.source !== 'manual' && s.ended_at);const rata = (x: Sesi[]) => (timer(x).length ? Math.round(timer(x).reduce((a, s) => a + detik(s, now), 0) / timer(x).length) : 0);
  const rataKini = rata(sesi), rataLalu = rata(sesiLalu);const selisihMenit = Math.round(rataKini / 60) - Math.round(rataLalu / 60);
  const narasi = susunNarasi(sesi, hari, terlambatPerProject(tugas, now), now);const seri = seriFokus(hari);const ringkasanSeri = ringkasSeri(seri.titik, seri.mingguan);
  const peta = petaFokus(sesi, now);const bagian = perProject(sesi, now);const ada = st.totalFokus > 0;

  return (
    <div className="space-y-12 lg:pr-5">
      {kepala}
      <ErrorBanner msg={searchParams.error} />
      <header>
        <p className="max-w-[22ch] font-serif text-[36px] font-normal leading-[1.1] tracking-[-0.02em] text-ink sm:max-w-[26ch] sm:text-[52px] lg:max-w-[28ch] lg:text-[60px]">{narasi.judul.awal}<em className="text-primary">{narasi.judul.miring}</em>{narasi.judul.akhir}</p>
        <p className="mt-5 text-lg text-muted">{subJudul(narasi.jumlahPola, rg.hari)}</p>
      </header>

      <section aria-label="Angka utama" className="grid grid-cols-1 border-t-[1.5px] border-ink sm:grid-cols-2 lg:grid-cols-4">
        <Kpi besar={jamDesimal(st.totalFokus)} satuan="j" label="jam fokus" delta={teksDelta(bandingPersen(st.totalFokus, stLalu.totalFokus), '%', pembanding)} />
        <Kpi besar={String(mt.selesai)} label="tugas selesai" delta={teksDelta(bandingSelisih(mt.selesai, mtLalu.selesai), '', 'periode sebelumnya')} />
        <Kpi besar={mt.tepatWaktu === null ? '—' : String(mt.tepatWaktu)} satuan={mt.tepatWaktu === null ? undefined : '%'} label="selesai tepat waktu"
          delta={mt.tepatWaktu === null ? null : mtLalu.tepatWaktu === null ? { d: { arah: 'belum', nilai: 0 }, teks: 'Belum ada pembanding' } : teksDelta(bandingSelisih(mt.tepatWaktu, mtLalu.tepatWaktu), ' poin', 'periode sebelumnya')} />
        <Kpi besar={String(Math.round(rataKini / 60))} satuan="m" label="rata-rata sesi fokus" delta={rataKini && rataLalu ? teksDelta({ arah: selisihMenit === 0 ? 'sama' : selisihMenit > 0 ? 'naik' : 'turun', nilai: Math.abs(selisihMenit) }, ' m', 'periode sebelumnya') : null} />
      </section>

      {!ada ? <p className="rounded-2xl border border-dashed border-line bg-sunken px-5 py-12 text-center text-base text-muted">Belum ada waktu fokus tercatat pada {label}. Mulai sesi di halaman <Link href="/focus" className="font-medium text-primary-dark hover:underline">Fokus</Link> untuk melihat polamu di sini.</p> : (
        <>
          <div className="grid items-start gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section aria-labelledby="h-pekan"><h2 id="h-pekan" className={H2}>{seri.mingguan ? 'Jam fokus per pekan' : 'Jam fokus per hari'}</h2><p className={SUB}>{ringkasanSeri || `Total jam fokus selama ${label}.`}</p>
              <div className={`${KARTU} mt-6`}><GrafikArea titik={seri.titik} /></div></section>
            <section aria-labelledby="h-amat"><h2 id="h-amat" className={H2}>Pengamatan</h2><p className={SUB}>Disusun otomatis dari aktivitasmu</p>
              {narasi.pengamatan.length ? (
                <ol className="mt-6 border-t border-line">
                  {narasi.pengamatan.map((o, i) => (
                    <li key={i} className="flex gap-5 border-b border-line py-6"><span aria-hidden className="w-6 shrink-0 font-serif text-[36px] leading-none text-primary">{i + 1}</span>
                      <div className="min-w-0"><p className="text-lg leading-7 text-ink">{o.teks.map((x, j) => (x.tebal ? <b key={j} className="font-semibold">{x.t}</b> : <span key={j}>{x.t}</span>))}</p><p className="mt-2 text-sm text-muted">{o.saran}</p></div></li>))}
                </ol>) : <p className="mt-6 border-t border-line pt-6 text-base text-muted">Belum ada pengamatan. Pola muncul setelah ada cukup sesi fokus dan tugas bertenggat.</p>}
            </section>
          </div>
          <div className="grid items-start gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section aria-labelledby="h-peta"><h2 id="h-peta" className={H2}>Kapan kamu paling fokus</h2><p className={SUB}>Total menit fokus per jam dan hari, {label}</p><div className={`${KARTU} mt-6`}><PetaPanas peta={peta} /></div></section>
            <section aria-labelledby="h-bagi"><h2 id="h-bagi" className={H2}>Pembagian waktu</h2><p className={SUB}>Per project, {label}</p><div className={`${KARTU} mt-6`}><PembagianWaktu bagian={bagian} /></div></section>
          </div>
        </>)}
    </div>);
}

/** Tampilan "Tim" (Leader/Management): hanya metrik tugas. Waktu fokus bersifat pribadi (RLS 0011) dan tidak pernah ditampilkan untuk orang lain. */
async function TimView({ kepala, sb, rg, pembanding, error }: { kepala: React.ReactNode; sb: any; rg: ReturnType<typeof rentangHari>; pembanding: string; error?: string }) {
  const tugas = await tugasTim(sb); const now = Date.now(); const m = metrikTugas(tugas, rg.dari, rg.sampai, now); const lalu = metrikTugas(tugas, rg.prevDari, rg.prevSampai, now); const proj = terlambatPerProject(tugas, now);
  return (
    <div className="space-y-12 lg:pr-5">
      {kepala}<ErrorBanner msg={error} />
      <header><p className="max-w-[26ch] font-serif text-[36px] font-normal leading-[1.1] tracking-[-0.02em] text-ink sm:text-[52px] lg:text-[60px]">{m.terlambat > 0 ? <>{`${m.terlambat} tugas tim `}<em className="text-primary">melewati tenggat</em>.</> : <>Tenggat tim <em className="text-primary">terjaga</em>.</>}</p>
        <p className="mt-5 text-lg text-muted">Ringkasan tugas seluruh workspace. Waktu fokus bersifat pribadi, jadi tidak ditampilkan untuk tim.</p></header>
      <section aria-label="Angka tim" className="grid grid-cols-1 border-t-[1.5px] border-ink sm:grid-cols-2 lg:grid-cols-4">
        <Kpi besar={String(m.selesai)} label="tugas selesai" delta={teksDelta(bandingSelisih(m.selesai, lalu.selesai), '', 'periode sebelumnya')} />
        <Kpi besar={m.tepatWaktu === null ? '—' : String(m.tepatWaktu)} satuan={m.tepatWaktu === null ? undefined : '%'} label="selesai tepat waktu" delta={null} />
        <Kpi besar={String(m.aktif)} label="tugas aktif" delta={null} /><Kpi besar={String(m.terlambat)} label="melewati tenggat" delta={null} />
      </section>
      <section aria-labelledby="h-tp"><h2 id="h-tp" className={H2}>Tenggat per project</h2><p className={SUB}>Tugas terbuka yang lewat tenggat dibanding seluruh tugas project, dibandingkan dengan {pembanding} hanya untuk tugas selesai.</p>
        {proj.length ? <ul className={`${KARTU} mt-6 divide-y divide-line !py-2`}>{proj.map((p) => <li key={p.id} className="flex items-baseline justify-between gap-4 py-4 text-base"><span className="min-w-0 truncate font-medium text-ink">{p.nama}</span><span className="shrink-0 text-muted">{kata(p.terlambat)} dari {kata(p.total)} tugas terlambat</span></li>)}</ul> : <p className="mt-6 text-base text-muted">Belum ada tugas pada project.</p>}</section>
    </div>);
}
