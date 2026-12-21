import Link from 'next/link';
import Avatar, { AvatarMore } from '@/components/Avatar';
import CheckMark from '@/components/CheckMark';
import { StatusBadge } from '@/components/ui';
import { colorFor } from '@/lib/activity';
import { tanggalBaris } from '@/lib/tugas-saya';
import type { Tugas } from '@/lib/tugas';

/** Satu baris tugas bergaya editorial: kotak centang · judul + meta · PIC · tanggal · lencana status.
 *  Satu baris, satu garis pemisah, satu keputusan — menggantikan tumpukan kartu. Seluruh baris menuju detail tugas. */
export default function BarisTugas({ t }: { t: Tugas }) {
  const selesai = t.status === 'completed';
  const telat = !selesai && t.status !== 'cancelled' && !!t.due_at && new Date(t.due_at).getTime() < Date.now();
  const pic = t.pic ?? [];
  const meta = [t.cek_total ? `Checklist ${t.cek_done ?? 0}/${t.cek_total}` : t.cek_total === 0 ? 'Tanpa checklist' : null].filter(Boolean).join(' · ');
  return (
    <li className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b border-line py-4 sm:grid-cols-[20px_minmax(0,1fr)_auto_96px_auto]">
      <CheckMark on={selesai} />
      <div className="min-w-0">
        <Link href={`/tasks/${t.id}`} className={`block truncate text-base font-medium leading-6 hover:underline ${selesai ? 'text-faint line-through' : 'text-ink'}`}>{t.title}</Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.project_name ? colorFor(t.project_id) : 'transparent', border: t.project_name ? undefined : '1px dashed rgb(var(--line-strong))' }} />
            <span className="truncate">{t.project_name ?? 'Tanpa project'}</span></span>
          {meta && <span>{meta}</span>}
        </p>
      </div>
      <div className="col-start-2 flex items-center gap-3 sm:contents">
        <span className="flex -space-x-1.5 sm:justify-end" aria-label={pic.length ? `PIC: ${pic.join(', ')}` : 'Belum ada PIC'}>
          {pic.slice(0, 3).map((n, i) => <Avatar key={i} name={n} size="sm" className="ring-2 ring-canvas" />)}
          {pic.length > 3 && <AvatarMore n={pic.length - 3} className="ring-2 ring-canvas" />}
        </span>
        <span className={`num text-sm sm:text-right ${telat ? 'text-bad' : 'text-muted'}`}>{t.due_at ? tanggalBaris(t.due_at) : '—'}</span>
        <span className="sm:justify-self-end"><StatusBadge s={t.status} /></span>
      </div>
    </li>
  );
}
