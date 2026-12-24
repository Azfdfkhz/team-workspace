'use client';
// Sinyal bersama: semua angka waktu berhenti tepat saat Jeda/Selesai diklik, tanpa menunggu server.
import { useEffect, useState } from 'react';

const ACARA = 'timer-beku';
/** `saat` = waktu klik (ms). null = jalan lagi. */
export const bekukan = (saat: number | null) => window.dispatchEvent(new CustomEvent(ACARA, { detail: saat }));
export function useBeku(since: string | null) {
  const [beku, setBeku] = useState<number | null>(null);
  useEffect(() => {
    const dengar = (e: Event) => setBeku((e as CustomEvent<number | null>).detail);
    window.addEventListener(ACARA, dengar);
    return () => window.removeEventListener(ACARA, dengar);
  }, []);
  useEffect(() => { setBeku(null); }, [since]);
  return beku;
}
