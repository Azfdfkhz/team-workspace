import Link from 'next/link';
import Icon from '@/components/Icon';
import { AksiTugas, MetaTugas, RING } from '@/components/TugasRow';
import TugasRow from '@/components/TugasRow';
import { ErrorBanner, StatusBadge } from '@/components/ui';
import { DAYS_ID, wibKey } from '@/lib/datetime';
import { TAMPILAN, awalPekan, geserBulan, kisiBulan, namaBulan, tambahHari, type Tampilan } from '@/lib/kalender';
import type { Tugas } from '@/lib/tugas';

const HARI_SINGKAT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const href = (v: Tampilan, d: string) => `/calendar?v=${v}&d=${d}`;
/** Warna chip tugas di kisi: review = kuning, revisi = merah, lainnya = biru. */
const CHIP: Record<string, string> = { in_review: 'bg-warn-soft text-warn', revision: 'bg-bad-soft text-bad' };
const chip = (s: string) => CHIP[s] ?? 'bg-info-soft text-info';

function Chip({ t }: { t: Tugas }) {
  return <Link href={`/tasks/${t.id}`} title={t.title} className={`block truncate rounded-lg px-2 py-1 text-[10.5px] font-medium leading-tight ${chip(t.status)}`}>{t.title}</Link>;
}

/** Alamat form "Buat tugas" dengan deadline terisi tanggal `k` (hanya untuk Leader/Management). */
const hrefBaru = (v: Tampilan, k: string) => `/tasks/new?dari=calendar&v=${v}&tgl=${k}`;
function Tambah({ v, k, kecil }: { v: Tampilan; k: string; kecil?: boolean }) {
  return <Link href={hrefBaru(v, k)} aria-label={`Buat tugas untuk ${Number(k.slice(8))} ${namaBulan(k)}`} title="Buat tugas di tanggal ini"
    className={`flex shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-primary-soft hover:text-primary-dark focus-visible:bg-primary-soft ${kecil ? 'h-6 w-6' : 'h-7 w-7'}`}><Icon name="plus" className="h-3.5 w-3.5" /></Link>;
}

function Bulan({ d, hariIni, perHari, v, bisaBuat }: { d: string; hariIni: string; perHari: Map<string, Tugas[]>; v: Tampilan; bisaBuat: boolean }) {
  const bulan = d.slice(0, 7);
  return (
    <div role="grid" aria-label={namaBulan(d)}>
      <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[13px] font-medium text-muted">{HARI_SINGKAT.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="grid grid-cols-7 gap-2">
        {kisiBulan(d).flat().map((k) => {
          const isi = perHari.get(k) ?? []; const luar = !k.startsWith(bulan); const ini = k === hariIni;
          return (
            <div key={k} role="gridcell" aria-current={ini ? 'date' : undefined}
              className={`flex min-h-[124px] min-w-0 flex-col gap-1 rounded-2xl p-2 ${ini ? 'bg-surface ring-2 ring-primary-deep' : 'bg-sunken'}`}>
              <div className="flex items-center justify-between">
                <span className={`px-0.5 text-[13px] font-semibold ${luar ? 'text-faint' : 'text-ink'}`}>{Number(k.slice(8))}</span>
                {bisaBuat && <Tambah v={v} k={k} kecil />}
              </div>
              <div className="mt-auto space-y-1">
                {isi.slice(0, 2).map((t) => <Chip key={t.id} t={t} />)}
                {isi.length > 2 && <p className="px-1 text-[11px] font-medium text-muted">+{isi.length - 2} lagi</p>}
              </div>
            </div>);
        })}
      </div>
    </div>
  );
}

function Pekan({ d, hariIni, perHari, v, bisaBuat }: { d: string; hariIni: string; perHari: Map<string, Tugas[]>; v: Tampilan; bisaBuat: boolean }) {
  const mulai = awalPekan(d);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" role="grid" aria-label="Satu pekan">
      {Array.from({ length: 7 }, (_, i) => tambahHari(mulai, i)).map((k, i) => {
        const isi = perHari.get(k) ?? []; const ini = k === hariIni;
        return (
          <div key={k} role="gridcell" className={`min-h-[220px] min-w-0 rounded-2xl p-2.5 ${ini ? 'bg-surface ring-2 ring-primary-deep' : 'bg-sunken'}`}>
            <div className="mb-2 flex items-center justify-between"><p className="text-[13px] font-semibold text-ink">{HARI_SINGKAT[i]} <span className="text-muted">{Number(k.slice(8))}</span></p>{bisaBuat && <Tambah v={v} k={k} kecil />}</div>
            <div className="space-y-1.5">{isi.map((t) => <Chip key={t.id} t={t} />)}</div>
          </div>);
      })}
    </div>
  );
}

function Agenda({ d, hariIni, perHari }: { d: string; hariIni: string; perHari: Map<string, Tugas[]> }) {
  const hari = [...perHari.keys()].filter((k) => k.startsWith(d.slice(0, 7))).sort();
  if (!hari.length) return <p className="rounded-2xl bg-sunken py-14 text-center text-sm text-muted">Tidak ada deadline di bulan ini.</p>;
  return (
    <div className="space-y-6">
      {hari.map((k) => (
        <section key={k} aria-label={k}>
          <h2 className="mb-1 text-[11px] font-semibold uppercase tracking-[.08em] text-faint">{k === hariIni ? 'Hari ini · ' : ''}{DAYS_ID[new Date(`${k}T00:00:00Z`).getUTCDay()]}, {Number(k.slice(8))} {namaBulan(k).split(' ')[0]}</h2>
          <ul>{perHari.get(k)!.map((t) => <TugasRow key={t.id} t={t} />)}</ul>
        </section>))}
    </div>
  );
}

/** Tampilan Kalender: kartu kalender (Bulan / Pekan / Agenda) + panel "Agenda hari ini". */
export default function KalenderView({ v, d, hariIni, tugas, hariIniList, error, notice, bisaBuat = false }: {
  v: Tampilan; d: string; hariIni: string; tugas: Tugas[]; hariIniList: Tugas[]; error?: string; notice?: string; bisaBuat?: boolean;
}) {
  const perHari = new Map<string, Tugas[]>();
  for (const t of tugas) { if (!t.due_at) continue; const k = wibKey(t.due_at); perHari.set(k, [...(perHari.get(k) ?? []), t]); }
  const judul = v === 'pekan' ? `${Number(awalPekan(d).slice(8))} – ${Number(tambahHari(awalPekan(d), 6).slice(8))} ${namaBulan(tambahHari(awalPekan(d), 6))}` : namaBulan(d);
  const [sebelum, sesudah] = v === 'pekan' ? [tambahHari(d, -7), tambahHari(d, 7)] : [geserBulan(d, -1), geserBulan(d, 1)];
  const diHariIni = v === 'pekan' ? awalPekan(d) === awalPekan(hariIni) : d.slice(0, 7) === hariIni.slice(0, 7);
  const panah = 'flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink';
  return (
    <>
      <ErrorBanner msg={error} />
      {notice && <div role="status" className="mb-4 rounded-xl border border-line bg-ok-soft p-3 text-sm text-ok">{notice}</div>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_384px]">
        <section className="min-w-0 rounded-3xl bg-surface p-5 shadow-card sm:p-6" aria-labelledby="judul">
          <div className="mb-5 flex flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <h1 id="judul" className="mr-1 whitespace-nowrap text-[22px] font-bold text-ink">{judul}</h1>
              <Link href={href(v, sebelum)} aria-label="Sebelumnya" className={panah}><Icon name="left" className="h-4 w-4" /></Link>
              <Link href={href(v, sesudah)} aria-label="Berikutnya" className={panah}><Icon name="right" className="h-4 w-4" /></Link>
              {!diHariIni && <Link href={href(v, hariIni)} className="ml-1 text-[13px] font-medium text-primary-dark hover:underline">Hari ini</Link>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
            {bisaBuat && <Link href={hrefBaru(v, d.slice(0, 7) === hariIni.slice(0, 7) ? hariIni : d)} className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-primary-deep px-3.5 text-xs font-semibold text-on-primary transition-colors hover:bg-forest"><Icon name="plus" className="h-3.5 w-3.5" />Buat tugas</Link>}
            <nav aria-label="Tampilan kalender" className="flex shrink-0 gap-1.5">
              {TAMPILAN.map((t) => (
                <Link key={t.key} href={href(t.key, d)} aria-current={t.key === v ? 'page' : undefined}
                  className={`inline-flex h-8 items-center rounded-full px-3.5 text-xs transition-colors ${t.key === v ? 'bg-primary-soft font-semibold text-primary-dark' : 'bg-sunken font-medium text-ink/70 hover:text-ink'}`}>{t.label}</Link>))}
            </nav></div>
          </div>
          {v === 'bulan' ? <Bulan d={d} hariIni={hariIni} perHari={perHari} v={v} bisaBuat={bisaBuat} /> : v === 'pekan' ? <Pekan d={d} hariIni={hariIni} perHari={perHari} v={v} bisaBuat={bisaBuat} /> : <Agenda d={d} hariIni={hariIni} perHari={perHari} />}
        </section>

        <aside className="rounded-3xl bg-surface p-5 shadow-card sm:p-6" aria-labelledby="agenda-judul">
          <h2 id="agenda-judul" className="text-lg font-semibold text-ink">Agenda hari ini</h2>
          {hariIniList.length ? (
            <ul className="mt-3">
              {hariIniList.map((t) => (
                <li key={t.id} className="border-t border-line/70 py-4 first:border-t-0">
                  <div className="flex items-start gap-3">
                    <span aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${RING[t.status] ?? 'border-faint'}`} />
                    <Link href={`/tasks/${t.id}`} className="min-w-0 flex-1 text-sm font-semibold leading-snug text-ink hover:underline">{t.title}</Link>
                    <StatusBadge s={t.status} />
                  </div>
                  <div className="mt-1.5 pl-8"><MetaTugas t={t} /></div>
                  <div className="mt-3 flex justify-end"><AksiTugas t={t} /></div>
                </li>))}
            </ul>
          ) : <p className="mt-4 rounded-2xl bg-sunken py-10 text-center text-sm text-muted">Tidak ada agenda untuk hari ini.</p>}
        </aside>
      </div>
    </>
  );
}