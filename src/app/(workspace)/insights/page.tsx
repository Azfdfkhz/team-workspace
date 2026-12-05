import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { ErrorBanner } from '@/components/ui';
import Icon from '@/components/Icon';
import { sesiRentang } from '@/lib/waktu-data';
import { barisRiwayat, batasIso, hitungRentang, jam, perHari, rataPerTahap, RENTANG, rentangValid, statistik, tanggalPendek } from '@/lib/waktu';

const DAY3 = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const TINGGI = 150;

/** Insights — pola kerja dan riwayat waktu. Hanya angka deskriptif: tanpa target, peringkat, atau perbandingan dengan orang lain. */
export default async function Insights({ searchParams }: { searchParams: { r?: string; error?: string } }) {
  const { sb } = await requireMember();
  const r = rentangValid(searchParams.r);
  const { dari, sampai, label } = hitungRentang(r);
  const { dariIso, sampaiIso } = batasIso(dari, sampai);
  const sesi = await sesiRentang(sb, dariIso, sampaiIso);
  const hari = perHari(sesi, dari, sampai);
  const st = statistik(hari);
  const tahap = rataPerTahap(sesi); const maksTahap = Math.max(1, ...tahap.map((t) => t.rata));
  const baris = barisRiwayat(sesi); const maks = Math.max(1, ...hari.map((h) => h.fokus + h.istirahat));
  const padat = hari.length > 10;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink">Insights</h1>
          <p className="mt-1 text-sm leading-6 text-muted">Pola kerja dan riwayat waktu</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label="Rentang" className="flex gap-1 rounded-2xl bg-sunken p-1">
            {RENTANG.map((x) => <Link key={x.key} href={`/insights?r=${x.key}`} aria-current={x.key === r ? 'page' : undefined}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${x.key === r ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{x.label}</Link>)}
          </nav>
          <a href={`/insights/export?r=${r}`} download className="inline-flex h-10 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-sunken"><Icon name="download" className="h-4 w-4" />Ekspor</a>
        </div>
      </div>
      <ErrorBanner msg={searchParams.error} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-[28px] bg-surface p-6 shadow-card md:p-7" aria-labelledby="h-pola">
          <h2 id="h-pola" className="!text-lg !font-bold">Work Patterns</h2>
          <p className="mt-1 text-xs text-muted">Fokus (hijau) dan istirahat (pasir) · {label}</p>
          {!st.totalFokus && !st.totalIstirahat ? <p className="mt-8 rounded-2xl bg-sunken py-12 text-center text-sm text-muted">Belum ada waktu tercatat pada rentang ini.</p> : (
            <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_200px]">
              <div className="overflow-x-auto pb-1">
                <div className={`flex items-end ${padat ? 'gap-1.5' : 'gap-4'}`} style={{ minWidth: padat ? hari.length * 22 : undefined }} role="img"
                  aria-label={`Fokus per hari: ${hari.map((h) => `${tanggalPendek(h.key)} ${jam(h.fokus)}`).join(', ')}`}>
                  {hari.map((h, i) => {
                    const total = h.fokus + h.istirahat; const tinggi = total ? Math.max(14, Math.round((total / maks) * TINGGI)) : 8;
                    const tIst = total ? Math.round((h.istirahat / total) * tinggi) : 0; const ini = i === hari.length - 1;
                    return (
                      <div key={h.key} className="flex min-w-0 flex-1 flex-col items-center justify-end" title={`${tanggalPendek(h.key)} · fokus ${jam(h.fokus)} · istirahat ${jam(h.istirahat)}`}>
                        {!padat && <span className="mb-1.5 h-4 whitespace-nowrap text-[11px] text-muted">{h.fokus ? jam(h.fokus) : ''}</span>}
                        <div className="flex w-full max-w-[52px] flex-col overflow-hidden rounded-xl" style={{ height: tinggi }}>
                          {tIst > 0 && <span className="bg-warn-soft" style={{ height: tIst }} />}
                          <span className={`flex-1 ${ini ? 'bg-primary-deep' : h.fokus ? 'bg-primary/30' : 'bg-line'}`} />
                        </div>
                        <span className={`mt-2 text-[11px] ${ini ? 'font-semibold text-ink' : 'text-muted'}`}>{padat ? h.key.slice(8) : ini ? 'Hari ini' : DAY3[new Date(`${h.key}T00:00:00Z`).getUTCDay()]}</span>
                      </div>); })}
                </div>
              </div>
              <dl className="space-y-4 self-center text-sm">
                <div><dt className="text-xs text-muted">Rata-rata fokus per hari</dt><dd className="mt-1 text-2xl font-bold tracking-tight text-ink">{jam(st.rataFokusPerHari)}</dd></div>
                <div className="border-t border-line pt-4"><dt className="text-xs text-muted">Frekuensi sesi</dt><dd className="mt-1 text-xl font-bold tracking-tight text-ink">{st.jumlahSesi} sesi · {st.hariAktif} hari</dd></div>
                <div className="border-t border-line pt-4"><dt className="text-xs text-muted">Total istirahat</dt><dd className="mt-1 text-xl font-bold tracking-tight text-ink">{jam(st.totalIstirahat)}</dd></div>
              </dl>
            </div>)}
        </section>

        <section className="rounded-[28px] bg-surface p-6 shadow-card md:p-7" aria-labelledby="h-ref">
          <h2 id="h-ref" className="!text-lg !font-bold">Historical References</h2>
          <p className="mt-1 text-xs text-muted">Rata-rata fokus per tugas di tiap tahap · {label}</p>
          {!tahap.length ? <p className="mt-6 text-sm text-muted">Belum ada data tahap. Tahap diambil dari judul tugas sebelum tanda “—”, mis. “Modeling — Coconut Tree”.</p> : (
            <ul className="mt-5 space-y-4">
              {tahap.map((t) => (
                <li key={t.tahap}>
                  <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-ink">{t.tahap}</span><span className="text-xs text-muted">{t.data} data <b className="ml-1.5 text-sm font-semibold text-ink">{jam(t.rata)}</b></span></div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-primary/40" style={{ width: `${Math.max(4, Math.round((t.rata / maksTahap) * 100))}%` }} /></div>
                </li>))}
            </ul>)}
          <p className="mt-6 text-xs text-muted">Referensi, bukan target.</p>
        </section>
      </div>

      <section className="rounded-[28px] bg-surface p-6 shadow-card md:p-7" aria-labelledby="h-riwayat">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="h-riwayat" className="!text-lg !font-bold">Riwayat sesi</h2>
          <Link href="/time" className="text-sm font-semibold text-primary-dark hover:underline">Lihat semua riwayat</Link>
        </div>
        {!baris.length ? <p className="rounded-2xl bg-sunken py-10 text-center text-sm text-muted">Belum ada sesi.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="bg-sunken text-xs text-muted">
                <th className="rounded-l-xl px-4 py-2.5 font-medium">Tanggal</th><th className="px-4 py-2.5 font-medium">Tugas</th><th className="px-4 py-2.5 font-medium">Tahap</th>
                <th className="px-4 py-2.5 text-right font-medium">Fokus</th><th className="px-4 py-2.5 text-right font-medium">Istirahat</th><th className="rounded-r-xl px-4 py-2.5 text-right font-medium">Total</th></tr></thead>
              <tbody>
                {baris.slice(0, 10).map((b) => (
                  <tr key={b.key} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3 text-muted">{tanggalPendek(b.tanggal)}</td>
                    <td className="px-4 py-3 font-medium text-ink"><Link href={`/tasks/${b.task_id}`} className="hover:underline">{b.judul}</Link></td>
                    <td className="px-4 py-3 text-muted">{b.tahap ?? '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">{jam(b.fokus)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted">{jam(b.istirahat)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{jam(b.fokus + b.istirahat)}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </section>
    </div>);
}
