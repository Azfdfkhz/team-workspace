'use client';
import { useEffect, useState } from 'react';
import type { TocEntry } from '@/lib/documents/doc-model';

/** Daftar isi dengan penanda bagian yang sedang dibaca. */
export default function DocToc({ items }: { items: TocEntry[] }) {
  const [active, setActive] = useState(items[0]?.id ?? '');
  useEffect(() => {
    const els = items.map((t) => document.getElementById(t.id)).filter(Boolean) as HTMLElement[];
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    // Isi dokumen punya area gulir sendiri (data-doc-scroll): penanda bagian aktif mengikuti gulir di area itu.
    const root = els[0].closest('[data-doc-scroll]');
    const io = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setActive(seen.target.id);
    }, { root, rootMargin: '0px 0px -70% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="Daftar isi" className="flex flex-col gap-1">
      {items.map((t) => (
        <a key={t.id} href={`#${t.id}`} aria-current={active === t.id ? 'location' : undefined}
          onClick={(e) => { e.preventDefault(); document.getElementById(t.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setActive(t.id); }}
          className={`rounded-xl px-3 py-2 text-[15px] leading-snug transition-colors ${t.level === 2 ? 'ml-3' : ''} ${active === t.id ? 'bg-primary-light font-semibold text-primary' : 'text-ink/80 hover:bg-sunken hover:text-ink'}`}>
          {t.text}
        </a>))}
    </nav>
  );
}
