import Link from 'next/link';
import Icon from '@/components/Icon';
import CheckMark from '@/components/CheckMark';
import { StatusBadge, isOverdue } from '@/components/ui';
import PendingButton from '@/components/PendingButton';
import { dueLabel } from '@/lib/datetime';
import { colorFor } from '@/lib/activity';
import { jam } from '@/lib/waktu';
import { mulaiTugas } from '@/app/(workspace)/actions';
import type { Tugas } from '@/lib/tugas';

/** Warna cincin di kiri baris, sesuai status. */
export const RING: Record<string, string> = {
  revision: 'border-bad', in_progress: 'border-info', in_review: 'border-warn', completed: 'border-ok',
  todo: 'border-faint', not_started: 'border-faint', cancelled: 'border-line-strong',
};
const TOMBOL = {
  utama: 'bg-primary-deep text-on-primary hover:bg-forest',
  lembut: 'bg-primary-soft text-primary-dark hover:bg-primary-soft/70',
  garis: 'border border-line-strong bg-surface text-ink hover:bg-sunken',
};
const tombol = 'inline-flex h-9 min-w-[5.5rem] items-center justify-center whitespace-nowrap rounded px-4 text-xs font-semibold transition-colors sm:h-8';

/** Tombol aksi sesuai status: Lihat revisi · Submit · Mulai · Lihat. */
export function AksiTugas({ t, kembali = '/my-tasks' }: { t: Tugas; kembali?: string }) {
  if (t.status === 'revision') return <Link href={`/tasks/${t.id}`} className={`${tombol} ${TOMBOL.utama}`}>Lihat revisi</Link>;
  if (t.status === 'in_progress') return <Link href={`/tasks/${t.id}`} className={`${tombol} ${TOMBOL.utama}`}>Submit</Link>;
  if (t.status === 'todo' || t.status === 'not_started') return <form action={mulaiTugas.bind(null, t.id, kembali)}><PendingButton className={`${tombol} ${TOMBOL.lembut}`} pendingText="Memulai…">Mulai</PendingButton></form>;
  return <Link href={`/tasks/${t.id}`} className={`${tombol} ${TOMBOL.garis}`}>Lihat</Link>;
}

/** Baris keterangan: titik proyek · nama proyek · deadline (merah bila terlambat). */
export function MetaTugas({ t }: { t: Tugas }) {
  const telat = isOverdue(t);
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-4 text-muted">
      {t.project_name && <><span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: colorFor(t.project_id) }} /><span className="min-w-0 max-w-[16rem] truncate">{t.project_name}</span></>}
      {t.due_at && <>
        {t.project_name && <span aria-hidden>·</span>}
        <span className={`shrink-0 ${telat ? 'text-bad' : ''}`}>{dueLabel(t.due_at)}{telat ? ' · terlambat' : t.status === 'in_review' ? ' · menunggu review' : ''}</span></>}
      {!!t.cek_total && <><span aria-hidden>·</span><span className="inline-flex shrink-0 items-center gap-1" title="Checklist selesai"><Icon name="check" className="h-3 w-3 [stroke-width:3]" />{t.cek_done ?? 0}/{t.cek_total}</span></>}
      {(t.priority === 'urgent' || t.priority === 'high') && <><span aria-hidden>·</span><span className={`shrink-0 font-medium ${t.priority === 'urgent' ? 'text-bad' : 'text-warn'}`}>{t.priority === 'urgent' ? 'Mendesak' : 'Prioritas tinggi'}</span></>}
    </p>
  );
}

/** Satu baris tugas: kotak centang (terisi bila selesai) · judul · proyek & deadline · lencana status · tombol aksi.
 *  Pola "satu baris, satu garis pemisah, satu keputusan" — pengganti tumpukan kartu. */
export default function TugasRow({ t, kembali = '/my-tasks' }: { t: Tugas; kembali?: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line py-4 first:border-t-0 sm:flex-nowrap">
      <CheckMark on={t.status === 'completed'} />
      <div className="min-w-0 flex-1 basis-40">
        <Link href={`/tasks/${t.id}`} className={`block truncate text-base font-medium leading-6 hover:underline ${t.status === 'completed' ? 'text-faint line-through' : 'text-ink'}`}>{t.title}</Link>
        <div className="mt-1"><MetaTugas t={t} /></div>
      </div>
      {t.waktu !== undefined && <span className="hidden w-[4.5rem] shrink-0 text-right text-xs tabular-nums text-muted sm:block" title="Waktu tercatat"><span className="sr-only">Waktu tercatat </span>{jam(t.waktu)}</span>}
      {/* Kolom lencana & tombol berlebar tetap di layar lebar supaya antar baris rata lurus. */}
      <div className="flex shrink-0 items-center gap-4 max-sm:w-full max-sm:justify-between max-sm:pl-9">
        <div className="sm:w-28"><StatusBadge s={t.status} /></div>
        <div className="sm:flex sm:w-28 sm:justify-end"><AksiTugas t={t} kembali={kembali} /></div>
      </div>
    </li>
  );
}