import Link from 'next/link';
import Icon from '@/components/Icon';
import TugasRow from '@/components/TugasRow';
import PendingButton from '@/components/PendingButton';
import SheetSyncCard from '@/components/task/SheetSyncCard';
import { ErrorBanner, PRIORITY, StatusBadge } from '@/components/ui';
import { colorFor } from '@/lib/activity';
import { DAYS_ID, todayKey, wibKey } from '@/lib/datetime';
import { TAMPILAN, awalPekan, geserBulan, kisiBulan, libur, namaBulan, pekanKe, susunLajur, tambahHari, type Tampilan } from '@/lib/kalender';
import type { Tugas } from '@/lib/tugas';

const HARI_SINGKAT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
/** Alamat kalender: `d` = bulan/pekan yang dilihat, `p` = tanggal yang dipilih. `q` membawa filter. */
const alamat = (q: string) => (v: Tampilan, d: string, p?: string) => `/calendar?v=${v}&d=${d}${p ? `&p=${p}` : ''}${q}`;
type Href = ReturnType<typeof alamat>;
const labelHari = (k: string) => `${DAYS_ID[new Date(`${k}T00:00:00Z`).getUTCDay()]}, ${Number(k.slice(8))} ${namaBulan(k).split(' ')[0]}`;
const jamWib = (iso: string) => new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(11, 16).replace(':', '.');
const menit = (iso: string) => { const [j, m] = jamWib(iso).split('.').map(Number); return j * 60 + m; };
const terlambat = (t: Tugas) => t.status !== 'completed' && !!t.due_at && Date.parse(t.due_at) < Date.now();
const Titik = ({ id }: { id?: string | null }) => <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorFor(id) }} />;

export type FormKalender = {
  action: (fd: FormData) => Promise<void>;
  anggota: { id: string; nama: string }[]; proyek: { id: string; nama: string }[];
  sheets: { id: string; title: string; docType: string }[]; driveConnected: boolean;
};
export type BlokFokus = { id: string; taskId: string; judul: string; projectId: string | null; project: string | null; mulai: string; selesai: string | null };

function Bulan({ d, hariIni, pilih, perHari, href }: { d: string; hariIni: string; pilih: string; perHari: Map<string, Tugas[]>; href: Href }) {
  return (
    <div className="overflow-x-auto">
      <div role="grid" aria-label={namaBulan(d)} className="min-w-[640px] border-l border-t border-t-ink border-line">
        <div className="grid grid-cols-7">{['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((h) => <span key={h} className="border-b border-r border-line px-3 py-2.5 text-xs font-medium text-muted">{h}</span>)}</div>
        <div className="grid grid-cols-7">
          {kisiBulan(d).flat().map((k, i) => {
            const isi = perHari.get(k) ?? []; const raya = libur(k); const ini = k === hariIni;
            return (
              <div key={k} role="gridcell" aria-selected={k === pilih} className={`relative min-h-[132px] min-w-0 border-b border-r border-line p-2 ${k === pilih ? 'bg-primary-soft/40 ring-2 ring-inset ring-primary-deep' : i % 7 > 4 || raya ? 'bg-sunken/50' : ''}`}>
                <Link href={href('bulan', d, k)} aria-label={`Pilih ${labelHari(k)}`} aria-current={ini ? 'date' : undefined} className="absolute inset-0" />
                <span className={`pointer-events-none relative inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium ${ini ? 'bg-primary-deep text-on-primary' : k.startsWith(d.slice(0, 7)) ? 'text-ink' : 'text-faint'}`}>{Number(k.slice(8))}</span>
                {raya && <p className="pointer-events-none mt-1 px-1 font-serif text-sm italic text-primary-dark">{raya}</p>}
                <ul className="mt-1 space-y-1">
                  {isi.slice(0, 3).map((t) => (
                    <li key={t.id}><Link href={`/tasks/${t.id}`} title={t.title} className={`relative flex items-start gap-1.5 text-xs leading-snug hover:underline ${t.status === 'completed' ? 'text-faint line-through' : terlambat(t) ? 'text-bad' : 'text-ink'}`}>
                      <span className="mt-1 flex"><Titik id={t.project_id} /></span><span className="line-clamp-2 min-w-0">{t.title}</span></Link></li>))}
                </ul>
                {isi.length > 3 && <p className="pointer-events-none mt-1 px-1 text-xs text-muted">+{isi.length - 3} lagi</p>}
              </div>);
          })}
        </div>
      </div>
    </div>
  );
}

type Blok = { id: string; href: string; judul: string; ket: string; warna: string; mulai: number; selesai: number; coret?: boolean };
const PX = 72; // tinggi satu jam
const KOLOM_PEKAN = 'grid grid-cols-[64px_repeat(7,minmax(0,1fr))]';

function Pekan({ d, hariIni, perHari, fokus, href }: { d: string; hariIni: string; perHari: Map<string, Tugas[]>; fokus: BlokFokus[]; href: Href }) {
  const senin = awalPekan(d); const hari = Array.from({ length: 7 }, (_, i) => tambahHari(senin, i));
  const seharian = (t: Tugas) => { const m = menit(t.due_at!); return m >= 23 * 60 || m < 60; };
  const perKolom = hari.map((k) => {
    const tugas: Blok[] = (perHari.get(k) ?? []).filter((t) => !seharian(t)).map((t) => {
      const akhir = menit(t.due_at!);
      return { id: t.id, href: `/tasks/${t.id}`, judul: t.title, mulai: Math.max(0, akhir - 60), selesai: Math.max(60, akhir), coret: t.status === 'completed',
        ket: terlambat(t) ? 'Terlambat' : `Tenggat ${jamWib(t.due_at!)}`, warna: terlambat(t) ? '#B04332' : colorFor(t.project_id) };
    });
    const sesi: Blok[] = fokus.filter((f) => wibKey(f.mulai) === k).map((f) => {
      const mulai = menit(f.mulai); const lama = Math.round(((f.selesai ? Date.parse(f.selesai) : Date.now()) - Date.parse(f.mulai)) / 60000);
      return { id: f.id, href: `/tasks/${f.taskId}`, judul: `Fokus: ${f.judul}`, ket: f.project ?? jamWib(f.mulai), warna: colorFor(f.projectId), mulai, selesai: Math.min(1440, mulai + Math.max(30, lama)) };
    });
    return susunLajur([...tugas, ...sesi]);
  });
  const semua = perKolom.flat();
  const awal = Math.min(8, ...semua.map((b) => Math.floor(b.mulai / 60)));
  const akhir = Math.max(19, ...semua.map((b) => Math.ceil(b.selesai / 60)));
  const jamList = Array.from({ length: akhir - awal }, (_, i) => awal + i);
  const kini = menit(new Date().toISOString()); const y = (m: number) => ((m - awal * 60) / 60) * PX;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[820px]">
        <div className={KOLOM_PEKAN}>
          <span />
          {hari.map((k, i) => (
            <Link key={k} href={href('bulan', k, k)} aria-label={labelHari(k)} className="border-l border-line px-3 py-2 hover:bg-sunken">
              <span className={`block text-xs ${k === hariIni ? 'font-semibold text-ink' : 'text-muted'}`}>{HARI_SINGKAT[i]}</span>
              <span className={`mt-1 inline-flex h-10 min-w-10 items-center justify-center rounded-full font-serif text-2xl ${k === hariIni ? 'bg-primary-deep text-on-primary' : 'text-ink'}`}>{Number(k.slice(8))}</span>
            </Link>))}
        </div>
        <div className={`${KOLOM_PEKAN} border-y border-line`}>
          <span className="py-3 pr-2 text-right text-xs text-muted">Seharian</span>
          {hari.map((k) => (
            <div key={k} className="min-h-[56px] min-w-0 space-y-1 border-l border-line p-1.5">
              {libur(k) && <p className="truncate rounded-lg bg-primary-soft px-2 py-1 font-serif text-xs italic text-primary-dark">{libur(k)}</p>}
              {(perHari.get(k) ?? []).filter(seharian).map((t) => <Link key={t.id} href={`/tasks/${t.id}`} title={t.title} className="block truncate rounded-lg bg-primary-soft px-2 py-1 text-xs font-medium text-ink">Tenggat: {t.title}</Link>)}
            </div>))}
        </div>
        <div className={KOLOM_PEKAN}>
          <div>{jamList.map((j) => <div key={j} style={{ height: PX }} className="pr-2 text-right text-xs text-muted">{String(j).padStart(2, '0')}.00</div>)}</div>
          {perKolom.map((blok, i) => (
            <div key={hari[i]} className={`relative border-l border-line ${hari[i] === hariIni ? 'bg-primary-soft/40' : i > 4 ? 'bg-sunken/50' : ''}`}>
              {jamList.map((j) => <div key={j} style={{ height: PX }} className="border-b border-line" />)}
              {blok.map((b) => (
                <Link key={b.id} href={b.href} title={`${b.judul} · ${b.ket}`} className="absolute overflow-hidden rounded-lg border-l-[3px] bg-surface px-2 py-1 text-xs hover:z-20 hover:ring-1 hover:ring-line-strong"
                  style={{ top: y(b.mulai) + 2, height: Math.max(32, y(b.selesai) - y(b.mulai) - 4), left: `calc(${(b.lajur / b.dari) * 100}% + 3px)`, width: `calc(${100 / b.dari}% - 6px)`, borderColor: b.warna, backgroundImage: `linear-gradient(${b.warna}22, ${b.warna}22)` }}>
                  <span className={`line-clamp-2 font-semibold leading-snug ${b.coret ? 'text-faint line-through' : 'text-ink'}`}>{b.judul}</span>
                  <span className="block truncate text-muted">{b.ket}</span>
                </Link>))}
              {hari[i] === hariIni && kini >= awal * 60 && kini <= akhir * 60 && <div aria-label="Sekarang" className="absolute inset-x-0 z-10 border-t-2 border-bad" style={{ top: y(kini) }}><span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-bad" /></div>}
            </div>))}
        </div>
      </div>
    </div>
  );
}

function Agenda({ d, hariIni, pilih, perHari, href }: { d: string; hariIni: string; pilih: string; perHari: Map<string, Tugas[]>; href: Href }) {
  const hari = [...perHari.keys()].filter((k) => k.startsWith(d.slice(0, 7))).sort();
  if (!hari.length) return <p className="rounded-2xl bg-sunken py-14 text-center text-sm text-muted">Tidak ada deadline di bulan ini.</p>;
  return (
    <div className="space-y-6">
      {hari.map((k) => (
        <section key={k} aria-label={k}>
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-[.08em] text-faint"><Link href={href('agenda', d, k)} className={k === pilih ? 'text-primary-dark' : 'hover:text-ink'}>{k === hariIni ? 'Hari ini · ' : ''}{labelHari(k)}</Link></h2>
          <ul>{perHari.get(k)!.map((t) => <TugasRow key={t.id} t={t} />)}</ul>
        </section>))}
    </div>
  );
}

/** Form tambah tugas di panel kanan: tanggal sudah terisi dari tanggal yang dipilih. */
function TambahTugas({ f, v, d, pilih }: { f: FormKalender; v: Tampilan; d: string; pilih: string }) {
  return (
    <details className="group mt-5 rounded-3xl border border-dashed border-line-strong open:bg-sunken/60">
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

/** Tampilan Kalender: judul + navigasi, filter, lalu Bulan (dengan panel tanggal) / Pekan / Agenda. */
export default function KalenderView({ v, d, hariIni, pilih, tugas, fokus, sembunyi, saya, daftarProyek, panel, error, notice, form }: {
  v: Tampilan; d: string; hariIni: string; pilih: string; tugas: Tugas[]; fokus: BlokFokus[]; sembunyi: string[]; saya: boolean;
  daftarProyek: { id: string; nama: string }[]; panel: Tugas[]; error?: string; notice?: string; form?: FormKalender;
}) {
  const perHari = new Map<string, Tugas[]>();
  for (const t of tugas) { if (!t.due_at) continue; const k = wibKey(t.due_at); perHari.set(k, [...(perHari.get(k) ?? []), t]); }
  const filter = (x: string[], s: boolean) => `${x.length ? `&x=${x.join(',')}` : ''}${s ? '&saya=1' : ''}`;
  const href = alamat(filter(sembunyi, saya));
  const senin = awalPekan(d); const minggu = tambahHari(senin, 6); const bln = (k: string) => namaBulan(k).split(' ')[0];
  const judul = v !== 'pekan' ? namaBulan(d) : senin.slice(0, 7) === minggu.slice(0, 7)
    ? `${Number(senin.slice(8))}–${Number(minggu.slice(8))} ${bln(minggu)}` : `${Number(senin.slice(8))} ${bln(senin)} – ${Number(minggu.slice(8))} ${bln(minggu)}`;
  const [sebelum, sesudah] = v === 'pekan' ? [tambahHari(d, -7), tambahHari(d, 7)] : [geserBulan(d, -1), geserBulan(d, 1)];
  const bulat = 'flex h-11 items-center justify-center rounded-full border border-line-strong bg-surface text-sm font-semibold text-ink hover:bg-sunken';
  return (
    <div className="space-y-5">
      <ErrorBanner msg={error} />
      {notice && <div role="status" className="rounded-xl border border-line bg-ok-soft p-3 text-sm text-ok">{notice}</div>}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">{v === 'pekan' ? `Pekan ke-${pekanKe(d)}` : 'Kalender'}</p>
          <h1 className="page-title mt-1">{judul}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href(v, sebelum, pilih)} aria-label="Sebelumnya" className={`${bulat} w-11`}><Icon name="left" className="h-4 w-4" /></Link>
          <Link href={href(v, sesudah, pilih)} aria-label="Berikutnya" className={`${bulat} w-11`}><Icon name="right" className="h-4 w-4" /></Link>
          <Link href={href(v, todayKey(), todayKey())} className={`${bulat} px-5`}>Hari ini</Link>
          <nav aria-label="Tampilan kalender" className="flex rounded-full bg-sunken p-1">
            {TAMPILAN.map((t) => <Link key={t.key} href={href(t.key, d, pilih)} aria-current={t.key === v ? 'page' : undefined}
              className={`inline-flex h-9 items-center rounded-full px-5 text-sm ${t.key === v ? 'bg-surface font-semibold text-ink shadow-sm' : 'font-medium text-muted hover:text-ink'}`}>{t.label}</Link>)}
          </nav>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {daftarProyek.map((p) => {
          const mati = sembunyi.includes(p.id);
          return <Link key={p.id} href={`/calendar?v=${v}&d=${d}&p=${pilih}${filter(mati ? sembunyi.filter((i) => i !== p.id) : [...sembunyi, p.id], saya)}`} aria-pressed={!mati} role="button"
            className={`inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm ${mati ? 'text-faint line-through' : 'bg-surface text-ink'}`}><Titik id={p.id} />{p.nama}</Link>;
        })}
        <Link href={`/calendar?v=${v}&d=${d}&p=${pilih}${filter(sembunyi, !saya)}`} role="switch" aria-checked={saya} className="ml-auto flex items-center gap-3 text-sm text-muted">
          Hanya tugas saya
          <span aria-hidden className={`flex h-6 w-11 rounded-full p-0.5 ${saya ? 'justify-end bg-primary-deep' : 'bg-line-strong'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
        </Link>
      </div>
      {v === 'pekan' ? <Pekan d={d} hariIni={hariIni} perHari={perHari} fokus={fokus} href={href} />
        : v === 'agenda' ? <Agenda d={d} hariIni={hariIni} pilih={pilih} perHari={perHari} href={href} />
        : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Bulan d={d} hariIni={hariIni} pilih={pilih} perHari={perHari} href={href} />
          <aside className="rounded-3xl border border-line bg-surface p-6 xl:self-start" aria-labelledby="dipilih">
            <p className="text-xs text-muted">Dipilih</p>
            <h2 id="dipilih" className="mt-1 font-serif text-h3 leading-tight text-ink">{labelHari(pilih)}</h2>
            <p className="mt-2 border-b border-line pb-3 text-sm text-muted">{panel.length} tenggat tugas</p>
            <ul className="divide-y divide-line">
              {panel.map((t) => (
                <li key={t.id} className="flex gap-4 py-4">
                  <span className="num w-12 shrink-0 text-xs text-muted">{t.due_at ? jamWib(t.due_at) : ''}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/tasks/${t.id}`} className="text-sm font-semibold text-ink hover:underline">{t.title}</Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted"><Titik id={t.project_id} />{t.project_name ?? 'Tanpa project'}<StatusBadge s={t.status} /></div>
                  </div>
                </li>))}
            </ul>
            {form && <TambahTugas f={form} v={v} d={d} pilih={pilih} />}
          </aside>
        </div>)}
    </div>
  );
}
