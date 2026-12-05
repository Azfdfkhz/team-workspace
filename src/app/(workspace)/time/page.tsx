import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { ErrorBanner, Empty } from '@/components/ui';
import { HapusSesi } from '@/components/waktu/TimerKontrol';
import { sesiRentang } from '@/lib/waktu-data';
import { batasIso, detik, jam, jamMenit, ringkasHari, tahapDari, type Sesi } from '@/lib/waktu';
import { DAYS_ID, MONTHS_ID, todayKey, wibKey } from '@/lib/datetime';
import { awalBulan, awalPekan, tambahHari } from '@/lib/kalender';

const TAB = [['minggu', 'Minggu ini'], ['bulan', 'Bulan ini'], ['90', '90 hari']] as const;
const label = (key: string) => { const d = new Date(`${key}T00:00:00Z`); return `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()].slice(0, 3)}`; };

/** Riwayat Waktu — semua sesi fokus & istirahat milikmu, dikelompokkan per hari. Sesi bisa dihapus bila salah catat. */
export default async function RiwayatWaktu({ searchParams }: { searchParams: { r?: string; error?: string } }) {
  const { sb } = await requireMember();
  const r = TAB.find(([k]) => k === searchParams.r)?.[0] ?? 'minggu';
  const hari = todayKey();
  const dari = r === 'bulan' ? awalBulan(hari) : r === '90' ? tambahHari(hari, -89) : awalPekan(hari);
  const { dariIso, sampaiIso } = batasIso(dari, hari);
  const sesi = await sesiRentang(sb, dariIso, sampaiIso);
  const perHari = new Map<string, Sesi[]>();
  for (const s of sesi) { const k = wibKey(s.started_at); perHari.set(k, [...(perHari.get(k) ?? []), s]); }
  const hariUrut = [...perHari.keys()].sort().reverse();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-ink">Riwayat Waktu</h1>
          <p className="mt-1 text-sm leading-6 text-muted">Catatan pribadi — hanya kamu yang bisa melihatnya.</p>
        </div>
        <nav aria-label="Rentang" className="flex gap-1 rounded-2xl bg-sunken p-1">
          {TAB.map(([k, l]) => <Link key={k} href={`/time?r=${k}`} aria-current={k === r ? 'page' : undefined}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${k === r ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{l}</Link>)}
        </nav>
      </div>
      <ErrorBanner msg={searchParams.error} />
      {!hariUrut.length ? <Empty>Belum ada waktu tercatat pada rentang ini.</Empty> : hariUrut.map((k) => {
        const s = perHari.get(k)!; const h = ringkasHari(s, k);
        return (
          <section key={k} className="rounded-[28px] bg-surface p-5 shadow-card md:p-6" aria-label={label(k)}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="!text-base !font-bold">{k === hari ? 'Hari ini' : label(k)}</h2>
              <p className="text-xs text-muted">Fokus <b className="font-semibold text-ink">{jam(h.fokus)}</b> · Istirahat {jam(h.istirahat)} · {h.sesi} sesi</p>
            </div>
            <ul className="divide-y divide-line">
              {[...s].sort((a, b) => b.started_at.localeCompare(a.started_at)).map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="w-[108px] shrink-0 text-xs tabular-nums text-muted">{jamMenit(x.started_at)} – {x.ended_at ? jamMenit(x.ended_at) : 'sekarang'}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/tasks/${x.task_id}`} className="block truncate font-medium text-ink hover:underline">{x.task_title ?? 'Tugas'}</Link>
                    {(x.project_name || tahapDari(x.task_title)) && <p className="truncate text-xs text-muted">{[x.project_name, tahapDari(x.task_title)].filter(Boolean).join(' · ')}</p>}
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${x.kind === 'focus' ? 'bg-primary-soft text-primary-dark' : 'bg-warn-soft text-warn'}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{x.kind === 'focus' ? 'Fokus' : 'Istirahat'}</span>
                  <span className="w-[72px] shrink-0 text-right font-semibold tabular-nums text-ink">{x.ended_at ? jam(detik(x)) : 'berjalan'}</span>
                  <span className="w-8 shrink-0">{x.ended_at && <HapusSesi id={x.id} back={`/time`} />}</span>
                </li>))}
            </ul>
          </section>); })}
      {sesi.length >= 1000 && <p className="text-xs text-muted">Menampilkan 1000 sesi terbaru pada rentang ini.</p>}
    </div>);
}
