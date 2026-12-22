'use client';
import { useEffect, useRef, type ReactNode } from 'react';

/** Tombol pembuka + dialog. Terbuka juga lewat tautan #id. Isi tetap terpasang saat ditutup. */
export default function PopUp({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const buka = () => { if (!ref.current?.open) ref.current?.showModal(); };
  const tutup = () => {
    ref.current?.close();
    if (location.hash === `#${id}`) history.replaceState(history.state, '', location.pathname + location.search);
  };
  useEffect(() => {
    const cek = () => { if (location.hash === `#${id}`) buka(); };
    cek(); addEventListener('hashchange', cek);
    return () => removeEventListener('hashchange', cek);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <button type="button" className="btn btn-primary btn-lg w-full" onClick={buka}>{label}</button>
      <dialog ref={ref} id={id} aria-label={label} onCancel={(e) => { e.preventDefault(); tutup(); }}
        className="max-h-[90vh] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-black/50">
        <div className="flex justify-end px-3 pt-3"><button type="button" className="btn btn-sm" onClick={tutup}>Tutup</button></div>
        {children}
      </dialog>
    </>
  );
}
