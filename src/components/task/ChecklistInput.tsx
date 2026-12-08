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
            <span aria-hidden className="h-5 w-5 shrink-0 rounded-md border-2 border-line-strong" />
            <label className="sr-only" htmlFor={`cek-${r.k}`}>Langkah {i + 1}</label>
            <input
              id={`cek-${r.k}`} name="checklist" value={r.v} maxLength={300} autoComplete="off"
              ref={(el) => { if (el) refs.current.set(r.k, el); else refs.current.delete(r.k); }}
              onChange={(e) => { const v = e.target.value; setRows((x) => x.map((y) => (y.k === r.k ? { ...y, v } : y))); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); if (r.v.trim()) tambahSetelah(r.k); }
                else if (e.key === 'Backspace' && !r.v && rows.length > 1) { e.preventDefault(); hapus(r.k); }
              }}
              placeholder={placeholders[i] ?? 'Langkah berikutnya'} className="input !min-h-10 min-w-0 flex-1" />
            <button type="button" onClick={() => hapus(r.k)} aria-label={`Hapus langkah ${i + 1}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-bad">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </li>))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button type="button" onClick={() => tambahSetelah(null)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-4 text-xs font-semibold text-primary-dark transition-colors hover:bg-primary-soft/70">
          <Icon name="plus" className="h-4 w-4" />Tambah langkah</button>
        <span className="text-xs text-muted" aria-live="polite">{isi} langkah</span>
      </div>
    </div>
  );
}
