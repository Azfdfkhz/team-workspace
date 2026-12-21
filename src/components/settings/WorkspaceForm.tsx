'use client';
import { useRef, useState } from 'react';
import { initials } from '@/lib/activity';

type Props = { aksi: (fd: FormData) => void | Promise<void>; nama: string; deskripsi: string; zona: string };

/** Form Workspace untuk Leader. Bar "Simpan perubahan" muncul hanya bila ada isian yang berubah. */
export default function WorkspaceForm({ aksi, nama, deskripsi, zona }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [kini, setKini] = useState({ name: nama, description: deskripsi });
  const berubah = kini.name !== nama || kini.description !== deskripsi;

  return (
    <form ref={form} action={aksi} onReset={() => setKini({ name: nama, description: deskripsi })}>
      <section className="card" aria-labelledby="umum-title">
        <h2 id="umum-title" className="mb-4 text-lg">Umum</h2>
        <div className="mb-5 flex items-center gap-4">
          <span aria-hidden className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary-dark">{initials(kini.name)}</span>
          <div><p className="text-sm font-medium text-ink">Logo workspace</p><p className="text-xs text-muted">Sementara memakai inisial nama workspace.</p></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Nama workspace</label>
            <input id="name" name="name" required maxLength={120} value={kini.name} onChange={(e) => setKini((k) => ({ ...k, name: e.target.value }))} className="input" /></div>
          <div><label className="label" htmlFor="zona">Zona waktu</label>
            <input id="zona" value={zona === 'Asia/Jakarta' ? 'Asia/Jakarta (WIB)' : zona} readOnly aria-describedby="zona-ket" className="input bg-sunken text-muted" />
            <p id="zona-ket" className="mt-1 text-xs text-faint">Semua jadwal di aplikasi memakai WIB.</p></div>
        </div>
        <div className="mt-4"><label className="label" htmlFor="description">Deskripsi</label>
          <textarea id="description" name="description" rows={3} value={kini.description} onChange={(e) => setKini((k) => ({ ...k, description: e.target.value }))} className="input" /></div>
      </section>
      {berubah && (
        <div role="region" aria-label="Perubahan belum disimpan" className="sticky bottom-20 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4 border border-line lg:bottom-4">
          <p className="text-sm text-muted">Ada perubahan yang belum disimpan</p>
          <div className="flex gap-2"><button type="reset" className="btn">Batalkan</button><button className="btn btn-primary">Simpan perubahan</button></div>
        </div>
      )}
    </form>
  );
}
