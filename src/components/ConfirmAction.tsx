'use client';
// Konfirmasi tindakan merusak (hapus/arsip) — satu pola untuk seluruh aplikasi.
// Memakai <dialog> bawaan browser: fokus terkunci di dalam dialog, Esc menutup, fokus kembali ke pemicu.
import { useId, useRef, type ReactNode } from 'react';
import PendingButton from './PendingButton';

type Props = {
  /** Server action yang dijalankan setelah pengguna menekan tombol konfirmasi. */
  action: (fd: FormData) => void | Promise<void>;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  pendingText?: string;
  /** Isi tombol pemicu (teks atau ikon) dan nama aksesibelnya. */
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName?: string;
  /** Field tersembunyi yang dikirim ke action (mis. id). */
  fields?: Record<string, string>;
};

export default function ConfirmAction({ action, title, message, confirmLabel, pendingText = 'Memproses…', trigger, triggerLabel, triggerClassName = 'btn btn-sm', fields }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const tid = `${useId()}-judul`;
  return (
    <>
      <button type="button" aria-label={triggerLabel} title={triggerLabel} className={triggerClassName} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} aria-labelledby={tid} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(92vw,420px)] rounded-dialog border border-line bg-surface p-6 text-ink shadow-pop backdrop:bg-ink/40">
        <h2 id={tid} className="text-lg font-semibold">{title}</h2>
        <div className="mt-2 text-sm leading-6 text-muted">{message}</div>
        <form action={action} className="mt-6 flex flex-wrap justify-end gap-2">
          {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Batal</button>
          <PendingButton className="btn btn-danger" pendingText={pendingText}>{confirmLabel}</PendingButton>
        </form>
      </dialog>
    </>
  );
}
