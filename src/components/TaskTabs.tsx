'use client';
import { useEffect, useState, type ReactNode } from 'react';

/** Tab halaman tugas. Semua panel tetap terpasang agar isian formulir tidak hilang saat berpindah tab. */
export default function TaskTabs({ tabs }: { tabs: { id: string; label: string; n?: number; isi: ReactNode }[] }) {
  const [aktif, setAktif] = useState(tabs[0].id);
  useEffect(() => {
    const baca = () => { const h = location.hash.slice(1); if (tabs.some((t) => t.id === h)) setAktif(h); };
    baca(); addEventListener('hashchange', baca);
    return () => removeEventListener('hashchange', baca);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pilih = (id: string) => { setAktif(id); history.replaceState(history.state, '', `#${id}`); };
  return (
    <div className="min-w-0">
      <div role="tablist" aria-label="Bagian tugas" className="flex gap-6 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={aktif === t.id} aria-controls={`panel-${t.id}`} onClick={() => pilih(t.id)}
            className={`-mb-px shrink-0 border-b-2 py-3 text-base ${aktif === t.id ? 'border-primary font-semibold text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
            {t.label}{t.n ? <span className="num ml-1.5 text-sm text-faint">{t.n}</span> : null}
          </button>))}
      </div>
      {tabs.map((t) => <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={aktif !== t.id} className="pt-8">{t.isi}</div>)}
    </div>
  );
}
