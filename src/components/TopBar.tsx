'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Icon from './Icon';

/** Pencarian (GET /search, pintasan Ctrl/⌘+K), tombol "+ Buat tugas" (hanya Leader/Management),
 *  lonceng notifikasi (titik merah bila ada yang belum dibaca), dan avatar akun. */
export default function TopBar({ unread, initials, canCreate }: { unread: number; initials: string; canCreate: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  return (
    <header className="mb-4 flex h-11 items-center gap-2 sm:gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-bold text-on-primary lg:hidden" aria-hidden>T</span>
      <form action="/search" method="get" role="search" className="h-11 min-w-0 flex-1 rounded-[14px] bg-surface shadow-card focus-within:outline focus-within:outline-2 focus-within:outline-primary/40">
        <label htmlFor="global-q" className="sr-only">Cari tugas, file, atau anggota</label>
        <input id="global-q" ref={ref} name="q" type="search" minLength={2} maxLength={80} autoComplete="off" placeholder="Cari tugas, file, atau anggota..."
          className="h-full w-full rounded-[14px] bg-transparent px-5 text-sm text-ink outline-none placeholder:text-faint" />
      </form>
      {canCreate && (
        <Link href="/tasks/new" aria-label="Buat tugas" className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary-deep px-3.5 text-sm font-semibold text-on-primary shadow-card transition-colors hover:bg-forest sm:px-5">
          <Icon name="plus" className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">+ Buat tugas</span>
        </Link>
      )}
      <Link href="/notifications" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface text-ink shadow-card hover:bg-sunken">
        <Icon name="bell" className="h-5 w-5" />{unread > 0 && <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-bad ring-2 ring-surface" />}
      </Link>
      <Link href="/settings" aria-label="Pengaturan akun" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-peach text-sm font-bold text-peach-ink shadow-card">{initials}</Link>
    </header>
  );
}