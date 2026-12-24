'use client';
import { useEffect, useState, useTransition } from 'react';
import Icon from '@/components/Icon';
import { JamStopwatch } from './FokusKlien';
import { bekukan } from './beku';
import { jedaTimer, mulaiSesi } from '@/app/(workspace)/time/actions';

export default function Stopwatch({ taskId, back, since, sebelumnya, bulat, children }: { taskId: string; back: string; since: string | null; sebelumnya: number; bulat: string; children: React.ReactNode }) {
  const [w, setW] = useState({ since, sebelumnya });
  const [sibuk, mulai] = useTransition();
  useEffect(() => { setW({ since, sebelumnya }); }, [since, sebelumnya]);
  const klik = () => {
    const jalan = w.since;
    bekukan(jalan ? Date.now() : null);
    setW(jalan ? { since: null, sebelumnya: w.sebelumnya + Math.max(0, Math.floor((Date.now() - Date.parse(jalan)) / 1000)) } : { since: new Date().toISOString(), sebelumnya: w.sebelumnya });
    mulai(async () => { try { await (jalan ? jedaTimer(back) : mulaiSesi(taskId, back, 'focus')); } catch (e) { bekukan(null); setW({ since, sebelumnya }); throw e; } });
  };
  return (
    <>
      <JamStopwatch since={w.since} sebelumnya={w.sebelumnya} />
      <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
        {/* "Selesaikan tugas": bekukan angka begitu diklik. */}
        <div onClickCapture={() => { const t = Date.now(); bekukan(t); if (w.since) setW({ since: null, sebelumnya: w.sebelumnya + Math.max(0, Math.floor((t - Date.parse(w.since)) / 1000)) }); }}>{children}</div>
        <button type="button" disabled={sibuk} aria-label={w.since ? 'Jeda stopwatch' : 'Mulai fokus'} className={bulat} onClick={klik}><Icon name={w.since ? 'pause' : 'play'} className="h-9 w-9 fill-current" /></button>
      </div>
      <p role="status" className="mt-2 h-4 text-center text-xs text-white/60">{sibuk ? 'Menyimpan…' : ''}</p>
    </>);
}
