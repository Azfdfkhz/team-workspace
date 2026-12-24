'use client';
import { useSearchParams } from 'next/navigation';

export default function PindahInfo({ nama }: { nama: string }) {
  if (!useSearchParams().get('pindah')) return null;
  return <div role="status" className="mb-4 rounded-2xl border border-ok bg-ok-soft p-3 text-sm font-semibold text-ok">✓ Berhasil pindah. Kamu sekarang di workspace “{nama}”.</div>;
}
