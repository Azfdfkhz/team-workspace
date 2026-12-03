'use client';
import type { ReactNode } from 'react';

/** Tombol pembuka tutorial. Hanya mengirim sinyal 'buka-tutorial' yang didengarkan komponen Tutorial di layout. */
export default function BukaTutorial({ className = 'btn', children = 'Lihat tutorial' }: { className?: string; children?: ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event('buka-tutorial'))}>{children}</button>;
}