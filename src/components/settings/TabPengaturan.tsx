import Link from 'next/link';

export type TabId = 'akun' | 'tampilan' | 'notifikasi' | 'workspace' | 'integrasi';
const DAFTAR: { id: TabId; label: string; hanyaLeader?: boolean }[] = [
  { id: 'akun', label: 'Akun saya' }, { id: 'tampilan', label: 'Tampilan' }, { id: 'notifikasi', label: 'Notifikasi' },
  { id: 'workspace', label: 'Workspace' }, { id: 'integrasi', label: 'Integrasi', hanyaLeader: true },
];

const Gembok = () => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

/** Tab berupa tautan (?tab=...): tidak butuh JavaScript dan bisa dibagikan. Tab terkunci tetap bisa dibuka (isinya info baca-saja). */
export default function TabPengaturan({ aktif, isLeader }: { aktif: TabId; isLeader: boolean }) {
  return (
    <nav aria-label="Bagian pengaturan" className="mb-6 flex justify-center gap-1 overflow-x-auto border-b border-line">
      {DAFTAR.map((t) => {
        const on = t.id === aktif;
        const kunci = (t.id === 'workspace' || t.id === 'integrasi') && !isLeader;
        return (
          <Link key={t.id} href={`/settings?tab=${t.id}`} replace aria-current={on ? 'page' : undefined}
            className={`-mb-px inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${on ? 'border-primary-deep text-primary-deep' : 'border-transparent text-muted hover:text-ink'}`}>
            {t.label}{kunci && <span title="Hanya Leader" className="text-faint"><Gembok /><span className="sr-only">(hanya Leader)</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
