'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';
import PendingButton from '@/components/PendingButton';
import SheetSyncCard from '@/components/task/SheetSyncCard';

type Doc = { id: string; title: string; docType: string };

/** Di halaman detail tugas: menyimpan tugas ke Spreadsheet belakangan, untuk tugas yang waktu dibuat lupa dicentang. Kartu baru dimuat saat dibuka agar tidak memanggil Google di setiap kunjungan. */
export default function TautkanSheet({ action, docs, driveConnected, openAwal = false }: {
  action: (fd: FormData) => Promise<void>; docs: Doc[]; driveConnected: boolean; openAwal?: boolean;
}) {
  const [open, setOpen] = useState(openAwal);
  return (
    <details open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)} className="mb-4 rounded-xl border border-dashed border-line-strong bg-surface">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 text-muted">Tugas ini <b className="font-semibold text-ink">belum tersimpan di Spreadsheet</b>. Lupa memasukkannya saat membuat tugas?</span>
        <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-xs font-semibold text-primary-dark"><Icon name="plus" className="h-4 w-4" />Tambahkan ke Spreadsheet</span>
      </summary>
      {open && (
        <form action={action} className="space-y-3 border-t border-line p-3">
          <SheetSyncCard defaultOn bare docs={docs} driveConnected={driveConnected} />
          <div className="flex justify-end"><PendingButton className="btn btn-primary" pendingText="Menyimpan…">Simpan ke Spreadsheet</PendingButton></div>
        </form>)}
    </details>
  );
}
