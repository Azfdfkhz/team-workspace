import Link from 'next/link';
import Icon from '@/components/Icon';
import Avatar from '@/components/Avatar';
import { AksiTugas, MetaTugas, RING } from '@/components/TugasRow';
import TugasRow from '@/components/TugasRow';
import PendingButton from '@/components/PendingButton';
import SheetSyncCard from '@/components/task/SheetSyncCard';
import { ErrorBanner, PRIORITY, StatusBadge } from '@/components/ui';
import { DAYS_ID, wibKey } from '@/lib/datetime';
import { TAMPILAN, awalPekan, geserBulan, kisiBulan, namaBulan, tambahHari, type Tampilan } from '@/lib/kalender';
import type { Tugas } from '@/lib/tugas';

const HARI_SINGKAT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
/** Alamat kalender: `d` = bulan/pekan yang dilihat, `p` = tanggal yang dipilih (isi panel kanan). */
const href = (v: Tampilan, d: string, p?: string) => `/calendar?v=${v}&d=${d}${p ? `&p=${p}` : ''}`;
/** Warna chip tugas di kisi: review = kuning, revisi = merah, lainnya = biru. */
const chip = (s: string) => (s === 'in_review' ? 'bg-warn-soft text-warn' : s === 'revision' ? 'bg-bad-soft text-bad' : 'bg-info-soft text-info');
const labelHari = (k: string) => `${DAYS_ID[new Date(`${k}T00:00:00Z`).getUTCDay()]}, ${Number(k.slice(8))} ${namaBulan(k).split(' ')[0]}`;

export type FormKalender = {
  action: (fd: FormData) => Promise<void>;
  anggota: { id: string; nama: string }[]; proyek: { id: string; nama: string }[];
  sheets: { id: string; title: string; docType: string }[]; driveConnected: boolean;
};

function Chip({ t }: { t: Tugas }) {
  return <Link href={`/tasks/${t.id}`} title={t.title} className={`relative z-10 block truncate rounded-lg px-2 py-1 text-[10.5px] font-medium leading-tight ${chip(t.status)}`}>{t.title}</Link>;
}

/** Satu sel tanggal: seluruh sel bisa diklik (memilih tanggal); chip tugas tetap tautan sendiri. */
function Sel({ k, v, d, hariIni, pilih, isi, luar, tinggi }: { k: string; v: Tampilan; d: string; hariIni: string; pilih: string; isi: Tugas[]; luar?: boolean; tinggi: string }) {
  const dipilih = k === pilih; const ini = k === hariIni;
  return (
    <div role="gridcell" aria-selected={dipilih} className={`relative flex min-w-0 flex-col gap-1 rounded-2xl p-2 transition-shadow ${tinggi} ${dipilih ? 'bg-surface ring-2 ring-primary-deep' : ini ? 'bg-surface ring-1 ring-primary-deep/50' : 'bg-sunken hover:ring-1 hover:ring-line-strong'}`}>
      <Link href={href(v, d, k)} aria-label={`Lihat tugas ${labelHari(k)}`} aria-current={ini ? 'date' : undefined} className="absolute inset-0 rounded-2xl" />
      <span className={`pointer-events-none relative px-0.5 text-[13px] font-semibold ${luar ? 'text-faint' : 'text-ink'}`}>{Number(k.slice(8))}{ini && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-primary-deep align-middle" aria-label="hari ini" />}</span>
      <div className="mt-auto space-y-1">
        {isi.slice(0, v === 'pekan' ? 12 : 2).map((t) => <Chip key={t.id} t={t} />)}
        {v !== 'pekan' && isi.length > 2 && <p className="pointer-events-none relative px-1 text-[11px] font-medium text-muted">+{isi.length - 2} lagi</p>}
      </div>
    </div>
  );
}

function Bulan({ d, hariIni, pilih, perHari }: { d: string; hariIni: string; pilih: string; perHari: Map<string, Tugas[]> }) {
  const bulan = d.slice(0, 7);
  return (
    <div role="grid" aria-label={namaBulan(d)}>
      <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[13px] font-medium text-muted">{HARI_SINGKAT.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="grid grid-cols-7 gap-2">
        {kisiBulan(d).flat().map((k) => <Sel key={k} k={k} v="bulan" d={d} hariIni={hariIni} pilih={pilih} isi={perHari.get(k) ?? []} luar={!k.startsWith(bulan)} tinggi="min-h-[124px]" />)}
      </div>
    </div>
  );
}

function Pekan({ d, hariIni, pilih, perHari }: { d: string; hariIni: string; pilih: string; perHari: Map<string, Tugas[]> }) {
  const mulai = awalPekan(d);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7" role="grid" aria-label="Satu pekan">
      {Array.from({ length: 7 }, (_, i) => tambahHari(mulai, i)).map((k, i) => (
        <div key={k} className="min-w-0">
          <p className="mb-1 px-1 text-[13px] font-semibold text-ink">{HARI_SINGKAT[i]} <span className="text-muted">{Number(k.slice(8))}</span></p>
          <Sel k={k} v="pekan" d={d} hariIni={hariIni} pilih={pilih} isi={perHari.get(k) ?? []} tinggi="min-h-[200px]" />
        </div>))}
    </div>
  );
}

function Agenda({ d, hariIni, pilih, perHari }: { d: string; hariIni: string; pilih: string; perHari: Map<string, Tugas[]> }) {
  const hari = [...perHari.keys()].filter((k) => k.startsWith(d.slice(0, 7))).sort();
  if (!hari.length) return <p className="rounded-2xl bg-sunken py-14 text-center text-sm text-muted">Tidak ada deadline di bulan ini.</p>;
  return (
    <div className="space-y-6">
      {hari.map((k) => (
        <section key={k} aria-label={k}>
          <h2 className="mb-1 text-[11px] font-semibold uppercase tracking-[.08em] text-faint"><Link href={href('agenda', d, k)} className={k === pilih ? 'text-primary-dark' : 'hover:text-ink'}>{k === hariIni ? 'Hari ini · ' : ''}{labelHari(k)}</Link></h2>
          <ul>{perHari.get(k)!.map((t) => <TugasRow key={t.id} t={t} />)}</ul>
        </section>))}
    </div>
  );
}

/** Siapa yang mengerjakan: avatar bertumpuk + nama. */
function Pic({ nama }: { nama: string[] }) {
  if (!nama.length) return <p className="text-[11.5px] text-faint">Belum ada PIC</p>;
  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-2">{nama.slice(0, 3).map((n, i) => <Avatar key={i} name={n} size="sm" className="ring-2 ring-surface" />)}</div>
      <p className="min-w-0 truncate text-[11.5px] text-muted">{nama.join(', ')}</p>
    </div>
  );
}

/** Form tambah tugas di panel kanan: tanggal sudah terisi dari tanggal yang dipilih. */
function TambahTugas({ f, v, d, pilih }: { f: FormKalender; v: Tampilan; d: string; pilih: string }) {
  return (
    <details className="group mt-5 rounded-2xl border border-line open:bg-sunken/60">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-primary-dark hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <Icon name="plus" className="h-4 w-4" />Tambah tugas di {labelHari(pilih)}</summary>
      <form action={f.action} className="space-y-3 px-4 pb-4 pt-1">
        <input type="hidden" name="v" value={v} /><input type="hidden" name="d" value={d} /><input type="hidden" name="tgl" value={pilih} />
        <div><label className="label" htmlFor="k-title">Judul *</label><input id="k-title" name="title" required maxLength={200} placeholder="Apa yang harus dikerjakan?" className="input" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="k-jam">Jam (WIB)</label><input id="k-jam" name="jam" type="time" defaultValue="17:00" required className="input" /></div>
          <div><label className="label" htmlFor="k-prio">Prioritas</label><select id="k-prio" name="priority" defaultValue="medium" className="input">{Object.entries(PRIORITY).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        </div>
        <div><label className="label" htmlFor="k-proj">Project</label><select id="k-proj" name="project" className="input"><option value="">Tanpa project</option>{f.proyek.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select></div>
        <fieldset><legend className="label">Siapa yang mengerjakan (PIC)</legend>
          <div className="flex flex-wrap gap-2">
            {f.anggota.map((m) => (
              <label key={m.id} className="cursor-pointer"><input type="checkbox" name="assignees" value={m.id} className="peer sr-only" />
                <span className="inline-flex h-8 items-center rounded-full bg-surface px-3.5 text-xs font-medium text-ink/80 ring-1 ring-line transition peer-checked:bg-primary-soft peer-checked:text-primary-dark peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">{m.nama}</span></label>))}
            {!f.anggota.length && <p className="text-xs text-muted">Belum ada anggota aktif. Undang dari halaman Team.</p>}
          </div></fieldset>
        <SheetSyncCard docs={f.sheets} driveConnected={f.driveConnected} />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Link href={`/tasks/new?dari=calendar&v=${v}&tgl=${pilih}`} className="text-xs text-muted underline hover:text-ink">Form lengkap (deskripsi, checklist)</Link>
          <PendingButton className="btn btn-primary" pendingText="Menyimpan…">Simpan tugas</PendingButton>
        </div>
      </form>
    </details>
  );
}

/** Tampilan Kalender: kartu kalender (Bulan / Pekan / Agenda) + panel tanggal yang dipilih (daftar tugas + tambah tugas). */
export default function KalenderView({ v, d, hariIni, pilih, tugas, panel, error, notice, form }: {
  v: Tampilan; d: string; hariIni: string; pilih: string; tugas: Tugas[]; panel: Tugas[]; error?: string; notice?: string; form?: FormKalender;
}) {
  const perHari = new Map<string, Tugas[]>();
  for (const t of tugas) { if (!t.due_at) continue; const k = wibKey(t.due_at); perHari.set(k, [...(perHari.get(k) ?? []), t]); }
  const judul = v === 'pekan' ? `${Number(awalPekan(d).slice(8))} – ${Number(tambahHari(awalPekan(d), 6).slice(8))} ${namaBulan(tambahHari(awalPekan(d), 6))}` : namaBulan(d);
  const [sebelum, sesudah] = v === 'pekan' ? [tambahHari(d, -7), tambahHari(d, 7)] : [geserBulan(d, -1), geserBulan(d, 1)];
  const diHariIni = v === 'pekan' ? awalPekan(d) === awalPekan(hariIni) : d.slice(0, 7) === hariIni.slice(0, 7);
  const panah = 'flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink';
  const hariIniDipilih = pilih === hariIni;
  return (
    <>
      <ErrorBanner msg={error} />
      {notice && <div role="status" className="mb-4 rounded-xl border border-line bg-ok-soft p-3 text-sm text-ok">{notice}</div>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_384px]">
        <section className="min-w-0 rounded-3xl bg-surface p-5 shadow-card sm:p-6" aria-labelledby="judul">
          <div className="mb-5 flex flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <h1 id="judul" className="mr-1 whitespace-nowrap text-[22px] font-bold text-ink">{judul}</h1>
              <Link href={href(v, sebelum, pilih)} aria-label="Sebelumnya" className={panah}><Icon name="left" className="h-4 w-4" /></Link>
              <Link href={href(v, sesudah, pilih)} aria-label="Berikutnya" className={panah}><Icon name="right" className="h-4 w-4" /></Link>
              {!diHariIni && <Link href={href(v, hariIni, hariIni)} className="ml-1 text-[13px] font-medium text-primary-dark hover:underline">Hari ini</Link>}
            </div>
            <nav aria-label="Tampilan kalender" className="flex shrink-0 gap-1.5">
              {TAMPILAN.map((t) => (
                <Link key={t.key} href={href(t.key, d, pilih)} aria-current={t.key === v ? 'page' : undefined}
                  className={`inline-flex h-8 items-center rounded-full px-3.5 text-xs transition-colors ${t.key === v ? 'bg-primary-soft font-semibold text-primary-dark' : 'bg-sunken font-medium text-ink/70 hover:text-ink'}`}>{t.label}</Link>))}
            </nav>
          </div>
          {v === 'bulan' ? <Bulan d={d} hariIni={hariIni} pilih={pilih} perHari={perHari} /> : v === 'pekan' ? <Pekan d={d} hariIni={hariIni} pilih={pilih} perHari={perHari} /> : <Agenda d={d} hariIni={hariIni} pilih={pilih} perHari={perHari} />}
        </section>

        <aside className="rounded-3xl bg-surface p-5 shadow-card sm:p-6 lg:sticky lg:top-4 lg:self-start" aria-labelledby="agenda-judul">
          <h2 id="agenda-judul" className="text-lg font-semibold text-ink">{hariIniDipilih ? 'Agenda hari ini' : labelHari(pilih)}</h2>
          <p className="mt-0.5 text-xs text-muted">{hariIniDipilih ? `${labelHari(pilih)} · termasuk yang terlambat dan jatuh tempo ≤ 3 hari` : `${panel.length} tugas dengan deadline di tanggal ini`}</p>
          {panel.length ? (
            <ul className="mt-3">
              {panel.map((t) => (
                <li key={t.id} className="border-t border-line/70 py-4 first:border-t-0">
                  <div className="flex items-start gap-3">
                    <span aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 ${RING[t.status] ?? 'border-faint'}`} />
                    <Link href={`/tasks/${t.id}`} className="min-w-0 flex-1 text-sm font-semibold leading-snug text-ink hover:underline">{t.title}</Link>
                    <StatusBadge s={t.status} />
                  </div>
                  <div className="mt-1.5 space-y-1.5 pl-8"><MetaTugas t={t} /><Pic nama={t.pic ?? []} /></div>
                  {hariIniDipilih && <div className="mt-3 flex justify-end"><AksiTugas t={t} /></div>}
                </li>))}
            </ul>
          ) : <p className="mt-4 rounded-2xl bg-sunken py-10 text-center text-sm text-muted">{hariIniDipilih ? 'Tidak ada agenda untuk hari ini.' : 'Belum ada tugas di tanggal ini.'}</p>}
          {form && <TambahTugas f={form} v={v} d={d} pilih={pilih} />}
        </aside>
      </div>
    </>
  );
}
