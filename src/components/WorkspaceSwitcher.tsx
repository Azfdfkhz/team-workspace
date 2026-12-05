import Icon from './Icon';
import { switchWorkspace, buatWorkspaceBaru } from '@/app/(workspace)/actions';

export type WsItem = { id: string; name: string; role_name: string | null; is_leader: boolean; is_active: boolean };

/** Pengalih workspace: daftar workspace milik pengguna + (khusus Leader) form membuat workspace baru. */
export default function WorkspaceSwitcher({ items, canCreate, summary, up = false }: {
  items: WsItem[]; canCreate: boolean; summary: React.ReactNode; up?: boolean;
}) {
  return (
    <details className="group relative">
      <summary aria-label="Pilih workspace" className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 rounded-2xl bg-sunken px-3 [&::-webkit-details-marker]:hidden">
        {summary}
        <Icon name="chevron" className="h-4 w-4 shrink-0 text-faint transition-transform group-open:rotate-180" />
      </summary>
      <div className={`absolute left-0 right-0 z-30 rounded-2xl border border-line bg-surface p-1.5 shadow-card ${up ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
        <ul className="flex flex-col gap-0.5">
          {items.map((w) => (
            <li key={w.id}>
              <form action={switchWorkspace.bind(null, w.id)}>
                <button disabled={w.is_active} aria-current={w.is_active ? 'true' : undefined}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${w.is_active ? 'bg-primary-soft font-semibold text-primary-dark' : 'text-ink hover:bg-sunken'}`}>
                  <span className="min-w-0 flex-1"><span className="block truncate">{w.name}</span><span className="block truncate text-xs font-normal text-muted">{w.role_name ?? '—'}</span></span>
                  {w.is_active && <span className="text-[11px]">Aktif</span>}
                </button>
              </form>
            </li>))}
        </ul>
        {canCreate && (
          <form action={buatWorkspaceBaru} className="mt-1.5 flex gap-1.5 border-t border-line p-1.5 pt-2.5">
            <label className="sr-only" htmlFor="ws-baru">Nama workspace baru</label>
            <input id="ws-baru" name="name" required maxLength={80} placeholder="Workspace baru…" className="input !min-h-[36px] min-w-0 flex-1 text-sm" />
            <button className="btn btn-sm">Buat</button>
          </form>)}
      </div>
    </details>
  );
}
