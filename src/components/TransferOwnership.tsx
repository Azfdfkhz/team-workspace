'use client';
// Transfer kepemilikan: pilih penerima dulu (tanpa pilihan bawaan), lalu konfirmasi lewat dialog yang menyebut nama penerima.
import { useRef, useState } from 'react';
import PendingButton from './PendingButton';

type Props = { action: (fd: FormData) => void | Promise<void>; members: { id: string; name: string }[] };

export default function TransferOwnership({ action, members }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [to, setTo] = useState('');
  const nama = members.find((m) => m.id === to)?.name ?? '';
  return (
    <div className="card mt-6 flex flex-wrap items-end gap-2">
      <div>
        <label className="label" htmlFor="to">Transfer kepemilikan ke</label>
        <select id="to" value={to} onChange={(e) => setTo(e.target.value)} className="input">
          <option value="">Pilih anggota…</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>
      <button type="button" className="btn" disabled={!to} onClick={() => ref.current?.showModal()}>Transfer kepemilikan…</button>
      <dialog ref={ref} aria-labelledby="transfer-judul" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto w-[min(92vw,420px)] rounded-dialog border border-line bg-surface p-6 text-ink shadow-pop backdrop:bg-ink/40">
        <h2 id="transfer-judul" className="text-lg font-semibold">Pindahkan kepemilikan ke {nama}?</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Anda dan {nama} saling menukar role: {nama} menjadi Leader, Anda menerima role Leader sebelumnya. Hanya Leader baru yang dapat menukarnya kembali.</p>
        <form action={action} className="mt-6 flex flex-wrap justify-end gap-2">
          <input type="hidden" name="to" value={to} />
          <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Batal</button>
          <PendingButton className="btn btn-danger" pendingText="Memindahkan…">Ya, pindahkan</PendingButton>
        </form>
      </dialog>
    </div>
  );
}
