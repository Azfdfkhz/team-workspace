import { HARI3, tingkat, type Peta, type TitikGrafik } from '@/lib/insights';
import { colorFor } from '@/lib/activity';
import { jam } from '@/lib/waktu';

const LANGKAH = [1, 2, 3, 5, 10, 20, 50];
/** Grafik area jam fokus (SVG, tanpa JS). Titik puncak diberi label; ringkasan teks tersedia untuk pembaca layar. */
export function GrafikArea({ titik }: { titik: TitikGrafik[] }) {
  const W = 640, H = 300, L = 46, R = 26, T = 34, B = 40; const jamMaks = Math.max(...titik.map((t) => t.fokus / 3600), 0.5);
  const langkah = LANGKAH.find((l) => jamMaks / l <= 3) ?? 50; const atas = Math.ceil(jamMaks / langkah) * langkah;
  const x = (i: number) => L + (titik.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (titik.length - 1)); const y = (j: number) => T + (1 - j / atas) * (H - T - B);
  const pts = titik.map((t, i) => [x(i), y(t.fokus / 3600)] as const); const garis = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ');
  const area = `${garis} L${pts[pts.length - 1][0].toFixed(1)} ${y(0)} L${pts[0][0].toFixed(1)} ${y(0)} Z`;
  let p = 0; titik.forEach((t, i) => { if (t.fokus > titik[p].fokus) p = i; });
  const tick = Array.from({ length: Math.floor(atas / langkah) + 1 }, (_, i) => i * langkah); const lompat = Math.ceil(titik.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" className="h-auto w-full" aria-label={`Jam fokus: ${titik.map((t) => `${t.label} ${jam(t.fokus)}`).join(', ')}`}>
      {tick.map((t) => (<g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" strokeWidth="1" /><text x={L - 14} y={y(t) + 4} textAnchor="end" fontSize="13" fill="rgb(var(--muted))">{t}j</text></g>))}
      <path d={area} fill="rgb(var(--primary) / .1)" /><path d={garis} fill="none" stroke="rgb(var(--primary-deep))" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map(([a, b], i) => <circle key={i} cx={a} cy={b} r={i === p ? 7 : 4.5} fill={i === p ? 'rgb(var(--primary-deep))' : 'rgb(var(--surface))'} stroke="rgb(var(--primary-deep))" strokeWidth="2.5" />)}
      {titik[p].fokus > 0 && <text x={pts[p][0]} y={pts[p][1] - 14} textAnchor="middle" fontSize="14" fontWeight="600" fill="rgb(var(--ink))">{(Math.round(titik[p].fokus / 360) / 10).toString().replace('.', ',')} j</text>}
      {titik.map((t, i) => (i % lompat === 0 ? <text key={t.key} x={x(i)} y={H - 10} textAnchor="middle" fontSize="13" fill="rgb(var(--muted))">{t.label}</text> : null))}
    </svg>);
}

/** Peta panas: baris = hari (Sen–Min), kolom = jam (WIB). Warna = banyaknya menit fokus; tiap sel punya teks alternatif. */
export function PetaPanas({ peta }: { peta: Peta }) {
  const jamList = Array.from({ length: peta.jam1 - peta.jam0 + 1 }, (_, i) => peta.jam0 + i); const kolom = `44px repeat(${jamList.length}, minmax(0, 1fr))`;
  return (
    <div>
      <div role="table" aria-label="Menit fokus per jam dan hari">
        <div role="row" className="grid gap-1.5 pb-2 text-center text-sm text-muted sm:gap-2" style={{ gridTemplateColumns: kolom }}><span aria-hidden />{jamList.map((j) => <span key={j} role="columnheader">{String(j).padStart(2, '0')}</span>)}</div>
        {peta.sel.map((baris, r) => (
          <div role="row" key={r} className="mt-1.5 grid items-center gap-1.5 sm:mt-2 sm:gap-2" style={{ gridTemplateColumns: kolom }}>
            <span role="rowheader" className="text-sm font-medium text-ink">{HARI3[r]}</span>
            {baris.map((d, c) => <span key={c} role="cell" title={`${HARI3[r]} ${String(jamList[c]).padStart(2, '0')}.00 · ${d >= 60 ? jam(d) : 'tidak ada fokus'}`} aria-label={`${HARI3[r]} ${String(jamList[c]).padStart(2, '0')}.00: ${d >= 60 ? jam(d) : 'tidak ada fokus'}`}
              className="h-9 rounded-lg sm:h-11" style={{ background: `rgb(var(--heat-${tingkat(d, peta.maks)}))` }} />)}
          </div>))}
      </div>
      <div className="mt-5 flex items-center justify-end gap-2 text-sm text-muted" aria-hidden><span>Sedikit</span>{[0, 1, 2, 3, 4].map((n) => <span key={n} className="h-4 w-6 rounded" style={{ background: `rgb(var(--heat-${n}))` }} />)}<span>Banyak</span></div>
    </div>);
}

export type BagianWaktu = { id: string | null; nama: string; detik: number };
/** Pembagian waktu per project: batang tersusun + legenda berisi persen dan durasi. */
export function PembagianWaktu({ bagian }: { bagian: BagianWaktu[] }) {
  const total = bagian.reduce((a, b) => a + b.detik, 0) || 1; const w = (b: BagianWaktu) => (b.id ? colorFor(b.id) : 'rgb(var(--control))');
  return (
    <div>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={bagian.map((b) => `${b.nama} ${Math.round((b.detik / total) * 100)}%`).join(', ')}>
        {bagian.map((b) => <span key={b.id ?? b.nama} style={{ width: `${(b.detik / total) * 100}%`, background: w(b) }} />)}
      </div>
      <ul className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-6 gap-y-5">
        {bagian.map((b) => (
          <li key={b.id ?? b.nama} className="min-w-0"><p className="flex items-center gap-2 text-base text-ink"><span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: w(b) }} /><span className="break-words">{b.nama}</span></p>
            <p className="num mt-1.5 font-serif text-[40px] font-normal leading-none tracking-[-0.02em] text-ink">{Math.round((b.detik / total) * 100)}%</p><p className="mt-1.5 text-sm text-muted">{jam(b.detik)}</p></li>))}
      </ul>
    </div>);
}
