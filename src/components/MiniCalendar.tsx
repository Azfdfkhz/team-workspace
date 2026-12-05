import Link from 'next/link';
import Icon from './Icon';
import { MONTHS_ID, todayKey, wibKey } from '@/lib/datetime';

const shift = (ym: string, d: number) => { const [y, m] = ym.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`; };
/** Kalender bulanan (Senin–Minggu) dengan titik pada hari yang punya deadline tugas aktif. Data = tugas dari database. */
export default function MiniCalendar({ tasks, month }: { tasks: { due_at: string | null }[]; month?: string }) {
  const today = todayKey();
  const ym = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : today.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const start = Date.UTC(y, m - 1, 1 - offset);
  const cells = Array.from({ length: 42 }, (_, i) => new Date(start + i * 864e5).toISOString().slice(0, 10));
  const per: Record<string, number> = {};
  for (const t of tasks) if (t.due_at) { const k = wibKey(t.due_at); per[k] = (per[k] ?? 0) + 1; }
  // deadline pekan ini (Senin–Minggu, WIB)
  const tdow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const wkStart = Date.parse(`${today}T00:00:00Z`) - tdow * 864e5;
  const week = cells.length && Object.entries(per).filter(([k]) => { const v = Date.parse(`${k}T00:00:00Z`); return v >= wkStart && v < wkStart + 7 * 864e5; }).reduce((a, [, n]) => a + n, 0);
  const nav = 'flex h-11 w-11 items-center justify-center rounded-full bg-sunken text-ink hover:bg-primary-light';
  return (
    <section className="card !rounded-[28px] !p-6" aria-label="Kalender deadline">
      <div className="mb-4 flex items-center justify-between">
        <Link href={`/?m=${shift(ym, -1)}`} aria-label="Bulan sebelumnya" className={nav}><Icon name="left" className="h-4 w-4" /></Link>
        <div className="text-center"><h2 className="!text-xl !font-bold">{MONTHS_ID[m - 1]} {y}</h2><p className="text-sm text-muted">{week} deadline pekan ini</p></div>
        <Link href={`/?m=${shift(ym, 1)}`} aria-label="Bulan berikutnya" className={nav}><Icon name="right" className="h-4 w-4" /></Link>
      </div>
      <div className="grid grid-cols-7 text-center text-sm text-muted">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => <span key={d} className="py-2">{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {cells.map((k) => {
          const inMonth = k.slice(0, 7) === ym; const isToday = k === today; const n = per[k] ?? 0;
          return (
            <div key={k} className="flex flex-col items-center py-1" aria-current={isToday ? 'date' : undefined}>
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-[15px] ${isToday ? 'bg-primary font-bold text-on-primary' : inMonth ? 'text-ink' : 'text-muted'}`}>{Number(k.slice(8))}</span>
              <span className="mt-0.5 flex h-1.5 gap-0.5" aria-label={n ? `${n} deadline` : undefined}>{Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} className="h-1.5 w-1.5 rounded-full bg-primary" />)}</span>
            </div>);
        })}
      </div>
    </section>
  );
}
