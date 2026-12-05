'use client';
// Jam digital hitung-maju. `base` = detik yang sudah tercatat; `since` = waktu mulai sesi berjalan (ISO) atau null bila tidak ada.
// Dihitung dari cap waktu (bukan dari jumlah tik), sehingga tetap akurat setelah tab tertidur atau dibuka kembali.
import { useEffect, useState } from 'react';
import { jamDigital } from '@/lib/waktu';

export default function LiveClock({ base, since, className = '' }: { base: number; since: string | null; className?: string }) {
  const hitung = () => base + (since ? Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 1000)) : 0);
  const [detik, setDetik] = useState(hitung);
  useEffect(() => {
    setDetik(hitung());
    if (!since) return;
    const id = setInterval(() => setDetik(hitung()), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, since]);
  // role="timer" bersifat aria-live=off: pembaca layar tidak diganggu tiap detik.
  return <span role="timer" suppressHydrationWarning className={`font-bold tabular-nums tracking-tight ${className}`}>{jamDigital(detik)}</span>;
}
