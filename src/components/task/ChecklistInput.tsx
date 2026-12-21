'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';

type Row = { k: number; v: string };

/** Isian checklist per langkah: satu kolom = satu item. Enter menambah baris, Backspace di baris kosong menghapusnya. Terkirim sebagai beberapa field `checklist`. */
export default function ChecklistInput({ placeholders = ['Riset referensi', 'Buat draf', 'Revisi & kirim'] }: { placeholders?: string[] }) {
  const [rows, setRows] = useState<Row[]>([{ k: 1, v: '' }]);
  const next = useRef(2);
  const refs = useRef(new Map<number, HTMLInputElement>());
  const fokus = useRef<number | null>(null);

  useEffect(() => {
    if (fokus.current !== null) { refs.current.get(fokus.current)?.focus(); fokus.current = null; }
  }, [rows]);

  const tambahSetelah = (k: number | null) => {
    const baru = { k: next.current++, v: '' };
    fokus.current = baru.k;
    setRows((r) => { if (k === null) return [...r, baru]; const i = r.findIndex((x) => x.k === k); return [...r.slice(0, i + 1), baru, ...r.slice(i + 1)]; });
  };
  const hapus = (k: number) => setRows((r) => {
    if (r.length === 1) return [{ k: r[0].k, v: '' }];
    const i = r.findIndex((x) => x.k === k);
    fokus.current = r[Math.max(0, i - 1)].k === k ? r[1].k : r[Math.max(0, i - 1)].k;
    return r.filter((x) => x.k !== k);
  });
  const isi = rows.filter((r) => r.v.trim()).length;

  return (
    <div>
      <ul className="space-y-2.5">
        {rows.map((r, i) => (
          <li key={r.k} className="flex items-center gap-2.5">
            <span aria-hidden className="h-5 w-5 shrink-0 rounded border-2 border-dashed border-control" />
            <label className="sr-only" htmlFor={`cek-${r.k}`}>Langkah {i + 1}</label>
            <input
              id={`cek-${r.k}`} name="checklist" value={r.v} maxLength={300} autoComplete="off"
              ref={(el) => { if (el) refs.current.set(r.k, el); else refs.current.delete(r.k); }}
              onChange={(e) => { const v = e.target.value; setRows((x) => x.map((y) => (y.k === r.k ? { ...y, v } : y))); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); if (r.v.trim()) tambahSetelah(r.k); }
                else if (e.key === 'Backspace' && !r.v && rows.length > 1) { e.preventDefault(); hapus(r.k); }
              }}
              placeholder={placeholders[i] ?? 'Langkah berikutnya'} className="input !min-h-10 min-w-0 flex-1 !border-0 !border-b !border-line !rounded-none !bg-transparent !px-0 focus:!border-primary" />
            <button type="button" onClick={() => hapus(r.k)} aria-label={`Hapus langkah ${i + 1}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-sunken hover:text-bad">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </li>))}
      </ul>
      <button type="button" onClick={() => tambahSetelah(null)} className="mt-3 inline-flex h-9 items-center gap-1.5 text-sm font-medium text-primary-dark hover:underline">
        <Icon name="plus" className="h-4 w-4" />Tambah item</button>
      <p className="mt-2 text-xs text-muted" aria-live="polite">Tekan Enter untuk item baru, Backspace di baris kosong untuk menghapus.{isi ? ` · ${isi} item` : ''}</p>
    </div>
  );
}
