'use client';
// Penjaga timer lupa dijeda. Terpasang di layout selama ada sesi berjalan, di halaman mana pun.
//  - Heartbeat tiap menit (tab terbuka, terlihat atau tidak). active = ada mouse/keyboard/sentuhan dalam 5 menit terakhir.
//  - Server menutup sesi sendiri bila tidak ada sinyal 30 menit (di waktu sinyal terakhir) atau 4 jam tanpa aktivitas.
//  - Bila sudah > 90 menit tanpa aktivitas, tanya: "Masih dikerjakan?" atau "Jeda sejak jam ...".
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { heartbeatTimer, jedaSejak } from '@/app/(workspace)/time/actions';
import { BATAS, perluTanya, jam } from '@/lib/waktu';

const JAM = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

export default function TimerGuard({ kind, confirmedAt, judul }: { kind: 'focus' | 'break'; confirmedAt: string; judul: string | null }) {
  const router = useRouter();
  const [konf, setKonf] = useState(confirmedAt);
  const [now, setNow] = useState(() => Date.now());
  const [pending, start] = useTransition();
  const terakhir = useRef(Date.now());

  useEffect(() => {
    const tandai = () => { terakhir.current = Date.now(); };
    const ev = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const;
    ev.forEach((e) => window.addEventListener(e, tandai, { passive: true }));
    const kirim = async () => {
      const aktif = Date.now() - terakhir.current < BATAS.aktifMs;
      try {
        const r = await heartbeatTimer(aktif);
        if (!r.open) { router.refresh(); return; }       // sesi sudah ditutup server (idle / batas waktu)
        if (aktif) setKonf(new Date().toISOString());
      } catch { /* jaringan putus: coba lagi pada tik berikutnya */ }
      setNow(Date.now());
    };
    void kirim();
    const id = setInterval(kirim, BATAS.heartbeatMs);
    const tik = setInterval(() => setNow(Date.now()), 30_000);
    const vis = () => { if (document.visibilityState === 'visible') void kirim(); };
    document.addEventListener('visibilitychange', vis);
    return () => { ev.forEach((e) => window.removeEventListener(e, tandai)); clearInterval(id); clearInterval(tik); document.removeEventListener('visibilitychange', vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!perluTanya(konf, now)) return null;
  const lama = Math.floor((now - Date.parse(konf)) / 1000);
  return (
    <div role="alertdialog" aria-label="Konfirmasi timer" className="fixed bottom-24 right-4 z-40 w-[min(92vw,360px)] rounded-2xl border border-line bg-surface p-4 shadow-card md:bottom-6 md:right-6">
      <p className="text-sm font-semibold text-ink">Masih mengerjakan{judul ? ` “${judul}”` : ''}?</p>
      <p className="mt-1 text-xs leading-5 text-muted">Timer {kind === 'break' ? 'istirahat' : 'fokus'} masih berjalan, tetapi tidak ada aktivitas selama {jam(lama)}. Terakhir terlihat aktif pukul {JAM.format(new Date(konf))}.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={pending} className="btn btn-primary btn-sm" onClick={() => start(async () => { const r = await heartbeatTimer(true); if (r.open) setKonf(new Date().toISOString()); else router.refresh(); })}>Masih dikerjakan</button>
        <button disabled={pending} className="btn btn-sm" onClick={() => start(async () => { await jedaSejak(konf); router.refresh(); })}>Jeda sejak {JAM.format(new Date(konf))}</button>
      </div>
    </div>
  );
}
