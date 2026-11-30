'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Icon from './Icon';

/** Pencarian (GET /search), pintasan Ctrl/⌘+K, lonceng notifikasi (titik merah bila ada yang belum dibaca), dan avatar. */
export default function TopBar({ unread, initials }: { unread: number; initials: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  return (
    <header className="mb-6 flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-on-primary md:hidden" aria-hidden>T</span>
      <form action="/search" method="get" role="search" className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full bg-surface px-5 focus-within:outline focus-within:outline-2 focus-within:outline-primary/40">
        <Icon name="search" className="h-5 w-5 shrink-0 text-muted" />
        <label htmlFor="global-q" className="sr-only">Cari tugas, file, atau anggota</label>
        <input id="global-q" ref={ref} name="q" type="search" minLength={2} maxLength={80} autoComplete="off" placeholder="Cari tugas, file, atau anggota..."
          className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" />
        <kbd className="hidden rounded-lg bg-sunken px-2.5 py-1 text-xs text-muted md:block">Ctrl K</kbd>
      </form>
      <Link href="/notifications" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'} className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-surface text-ink hover:bg-sunken">
        <Icon name="bell" className="h-6 w-6" />{unread > 0 && <span className="absolute right-3.5 top-3.5 h-2.5 w-2.5 rounded-full bg-bad ring-2 ring-surface" />}
      </Link>
      <Link href="/settings" aria-label="Pengaturan akun" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-light text-lg font-bold text-primary">{initials}</Link>
    </header>
  );
}
