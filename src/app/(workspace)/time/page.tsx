import Link from 'next/link';
import { requireMember } from '@/lib/auth/session';
import { ErrorBanner } from '@/components/ui';
import BatangFokus from '@/components/waktu/BatangFokus';
import { MenuSesi, TombolCatatManual, type OpsiTugas } from '@/components/waktu/RiwayatKlien';
import { sesiRentang, tugasUntukManual } from '@/lib/waktu-data';
import { batasIso, detik, jam, jamMenit, type Sesi } from '@/lib/waktu';
import { PERIODE_RIWAYAT, batangPerHari, batangPerJam, judulHari, labelRentangPanjang, perProject, periodeRiwayat, rentangRiwayat, ringkasRiwayat } from '@/lib/insights';
import { todayKey, wibKey } from '@/lib/datetime';
import { colorFor } from '@/lib/activity';
import { tambahHari } from '@/lib/kalender';

const H2 = 'font-serif text-[22px] font-normal leading-7 tracking-[-0.01em] text-ink sm:text-[26px]';
const fmtJam = (s: number) => jam(s);

/** Riwayat Waktu (desain Phase 05) — semua sesi fokus, istirahat, dan catatan manual milikmu, per hari. Pribadi: hanya kamu yang melihatnya. */
export default async function RiwayatWaktu(
  props: { searchParams: Promise<{ r?: string; p?: string; error?: string }> }
) {
  const searchParams = await props.searchParams;
  const { sb, user } = await requireMember();
  const r = periodeRiwayat(searchParams.r);const hari = todayKey();
  const { dari, sampai } = rentangRiwayat(r);const { dariIso, sampaiIso } = batasIso(dari, sampai);
  const [semua, opsi] = await Promise.all([sesiRentang(sb, dariIso, sampaiIso), tugasUntukManual(sb, user.id)]);
  const proyekAda = perProject(semua);const p = proyekAda.some((x) => x.id === searchParams.p) ? searchParams.p! : '';
  const sesi: Sesi[] = p ? semua.filter((s) => s.project_id === p) : semua;
  const ring = ringkasRiwayat(sesi);const perProj = perProject(sesi);
  const tugas: OpsiTugas[] = opsi;
  const link = (rr: string, pp = '') => `/time?r=${rr}${pp ? `&p=${pp}` : ''}`;

  const batang = r === 'hari' ? batangPerJam(sesi) : batangPerHari(sesi, dari, sampai, r === '7');
  const keys: string[] = [];for (let k = sampai; k >= dari && keys.length < 400; k = tambahHari(k, -1)) keys.push(k);
  const perHari = new Map<string, Sesi[]>();for (const s of sesi) { const k = wibKey(s.started_at); perHari.set(k, [...(perHari.get(k) ?? []), s]); }
  const tampilKeys = r === 'bulan' ? keys.filter((k) => perHari.has(k)) : keys;
  const labelTotal = dari === sampai ? `total ${labelRentangPanjang(dari, sampai)}` : `total ${labelRentangPanjang(dari, sampai)}`;
  const Angka = ({ s, label }: { s: number; label: string }) => {
    const m = Math.round(s / 60); const j = Math.floor(m / 60);
    return (<div><p className="num font-serif text-[44px] font-normal leading-[1.1] tracking-[-0.02em] text-ink sm:text-[56px]" aria-label={`${j ? `${j} jam ` : ''}${m % 60} menit`}>
      {j > 0 && <>{j}<span className="mx-0.5 text-lg text-muted sm:text-2xl"> j </span></>}{j > 0 ? String(m % 60).padStart(2, '0') : m}<span className="ml-1 text-lg text-muted sm:text-2xl">m</span></p>
      <p className="mt-1 text-base text-muted">{label}</p></div>);
  };

  return (
    <div className="space-y-8 lg:pr-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-base text-muted">Waktu yang tercatat</p><h1 className="page-title">Riwayat waktu</h1></div>
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label="Rentang" className="flex gap-1 rounded-full bg-sunken p-1.5">
            {PERIODE_RIWAYAT.map((x) => <Link key={x.key} href={link(x.key, p)} aria-current={x.key === r ? 'page' : undefined}
              className={`inline-flex h-10 items-center rounded-full px-5 text-base font-medium transition-colors ${x.key === r ? 'bg-surface text-ink' : 'text-muted hover:text-ink'}`}>{x.label}</Link>)}
          </nav>
          <a href={`/insights/export?r=${r}`} download className="inline-flex h-12 items-center rounded-full border border-line-strong bg-surface px-5 text-base font-semibold text-ink hover:bg-sunken">Ekspor CSV</a>
          <TombolCatatManual tugas={tugas} hariIni={hari} />
        </div>
      </div>
      <ErrorBanner msg={searchParams.error} />

      <section aria-label="Ringkasan" className="border-t-[1.5px] border-ink pt-6">
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4 lg:justify-start">
          <Angka s={ring.total} label={labelTotal} /><Angka s={ring.dariTimer} label="dari sesi fokus" /><Angka s={ring.manual} label="dicatat manual" /><Angka s={ring.rataSesiTimer} label="rata-rata sesi fokus" />
        </div>
      </section>

      {proyekAda.length > 0 && (
        <nav aria-label="Filter project" className="flex flex-wrap gap-2.5">
          {proyekAda.filter((x) => x.id).map((x) => { const on = x.id === p; return (
            <Link key={x.id} href={link(r, on ? '' : x.id!)} aria-pressed={on} className={`inline-flex h-11 items-center gap-2.5 rounded-full border px-5 text-base transition-colors ${on ? 'border-primary-deep bg-primary-soft text-ink' : 'border-line bg-surface text-ink hover:bg-sunken'}`}>
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: colorFor(x.id) }} />{x.nama}</Link>); })}
        </nav>)}

      <section aria-label="Grafik waktu fokus">
        <BatangFokus data={batang} rapat={r === 'bulan' || r === 'hari'} ringkasan={`Fokus ${r === 'hari' ? 'per jam' : 'per hari'}: ${batang.filter((b) => b.total).map((b) => `${b.label} ${b.sub}`).join(', ') || 'belum ada catatan'}`} />
      </section>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-9">
          {!tampilKeys.length && <p className="rounded-2xl border border-dashed border-line bg-sunken px-5 py-10 text-center text-base text-muted">Belum ada waktu tercatat pada rentang ini.</p>}
          {tampilKeys.map((k) => {
            const s = (perHari.get(k) ?? []).sort((a, b) => b.started_at.localeCompare(a.started_at)); const tot = s.filter((x) => x.kind === 'focus').reduce((a, x) => a + detik(x), 0);
            return (
              <section key={k} aria-label={judulHari(k, hari)}>
                <div className="flex items-baseline justify-between gap-3 border-b-[1.5px] border-ink pb-3"><h2 className={H2}>{judulHari(k, hari)}</h2><span className="shrink-0 text-base tabular-nums text-muted">{tot ? fmtJam(tot).replace(/ (\d) m$/, ' 0$1 m') : '0 m'}</span></div>
                {!s.length ? <p className="border-b border-line py-5 text-base text-muted">Tidak ada catatan waktu.</p> : (
                  <ul className="divide-y divide-line border-b border-line">
                    {s.map((x) => {
                      const man = x.source === 'manual'; const berjalan = !x.ended_at;
                      return (
                        <li key={x.id} className="flex items-center gap-3 py-4 text-base sm:gap-5">
                          <span className="hidden w-[150px] shrink-0 whitespace-nowrap text-base tabular-nums text-muted sm:block">{jamMenit(x.started_at)} – {x.ended_at ? jamMenit(x.ended_at) : 'sekarang'}</span>
                          <div className="min-w-0 flex-1">
                            <Link href={`/tasks/${x.task_id}`} className="block truncate font-medium text-ink hover:underline">{x.task_title ?? 'Tugas'}</Link>
                            <p className="flex items-center gap-2 truncate text-sm text-muted"><span className="tabular-nums sm:hidden">{jamMenit(x.started_at)}–{x.ended_at ? jamMenit(x.ended_at) : 'kini'} ·</span>
                              {x.project_name && <><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorFor(x.project_id) }} /><span className="truncate">{x.project_name}</span></>}</p>
                            {x.note && <p className="mt-1 line-clamp-2 text-sm text-faint">{x.note}</p>}
                          </div>
                          <span className={`hidden shrink-0 rounded-full px-3 py-1 text-sm font-medium sm:inline-block ${x.kind === 'break' ? 'bg-warn-soft text-warn' : man ? 'bg-sunken text-muted' : 'bg-primary-soft text-primary-dark'}`}>{x.kind === 'break' ? 'Istirahat' : man ? 'Manual' : 'Fokus'}</span>
                          <span className="w-[84px] shrink-0 text-right font-medium tabular-nums text-ink">{berjalan ? 'berjalan' : jam(detik(x))}</span>
                          <MenuSesi id={x.id} manual={man} berjalan={berjalan} catatan={x.note ?? ''} judul={x.task_title ?? 'Tugas'} tugas={tugas} hariIni={hari}
                            data={man ? { id: x.id, task: x.task_id, tanggal: wibKey(x.started_at), mulai: jamMenit(x.started_at).replace('.', ':'), selesai: x.ended_at ? jamMenit(x.ended_at).replace('.', ':') : '', catatan: x.note ?? '' } : undefined} />
                        </li>); })}
                  </ul>)}
              </section>
            ); })}
          {semua.length >= 1000 && <p className="text-xs text-muted">Menampilkan 1000 sesi terbaru pada rentang ini.</p>}
        </div>

        <aside aria-labelledby="h-proj" className="rounded-[20px] border border-line bg-surface p-6 lg:sticky lg:top-6">
          <h2 id="h-proj" className="font-serif text-[26px] font-normal leading-8 text-ink">Per project</h2>
          {!perProj.length ? <p className="mt-4 text-sm text-muted">Belum ada fokus pada rentang ini.</p> : (
            <ul className="mt-4 divide-y divide-line">
              {perProj.map((x) => (
                <li key={x.id ?? x.nama} className="py-3.5 first:pt-1">
                  <div className="flex items-baseline justify-between gap-3 text-base"><span className="min-w-0 truncate font-medium text-ink">{x.nama}</span><span className="shrink-0 tabular-nums text-muted">{jam(x.detik)}</span></div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden><div className="h-full rounded-full" style={{ width: `${Math.max(3, Math.round((x.detik / perProj[0].detik) * 100))}%`, background: x.id ? colorFor(x.id) : 'rgb(var(--control))' }} /></div>
                </li>))}
            </ul>)}
          <p className="mt-5 text-sm leading-6 text-muted">Catatan manual bisa diubah dan dihapus. Sesi fokus tercatat otomatis oleh timer: tambahkan catatan, atau hapus bila salah catat. Hanya kamu yang melihat riwayat ini.</p>
        </aside>
      </div>
    </div>
  );
}
