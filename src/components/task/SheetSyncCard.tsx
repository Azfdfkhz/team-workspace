'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { previewTaskSheet, type SheetPreview } from '@/app/(workspace)/tasks/sheet-actions';

type Doc = { id: string; title: string; docType: string };

/** Kartu "Simpan ke Spreadsheet" di form Buat tugas. Mengirim sheet_on / sheet_doc / sheet_tab (+ sheet_table bila tab berisi beberapa tabel) bersama form. */
export default function SheetSyncCard({ docs, driveConnected, defaultOn = false, bare = false, editorial = false }: { docs: Doc[]; driveConnected: boolean; defaultOn?: boolean; bare?: boolean; editorial?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  const [doc, setDoc] = useState(docs[0]?.id ?? '');
  const [tab, setTab] = useState('');
  const [table, setTable] = useState('');
  const [prev, setPrev] = useState<SheetPreview | null>(null);
  const [extra, setExtra] = useState<Record<string, string>>({});   // isian khusus tabel (mis. Script); dikirim sebagai sheet_x_<kolom>
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!on || !doc) { setPrev(null); setBusy(false); return; }
    const my = ++seq.current; setBusy(true);
    (async () => {
      let r: SheetPreview;
      try { r = await previewTaskSheet(doc, tab || undefined, table || undefined); } catch { r = { ok: false, error: 'Tidak bisa memeriksa spreadsheet. Periksa koneksi internet lalu coba lagi.' }; }
      if (my !== seq.current) return;                 // pilihan sudah berubah lagi: abaikan hasil lama
      setBusy(false); setPrev(r);
      if (r.ok && r.tab !== tab) setTab(r.tab);       // tab pertama dipilih otomatis
      if (r.ok && r.table !== table) setTable(r.table); // tabel pertama di tab itu dipilih otomatis
    })();
  }, [on, doc, tab, table]);

  const usable = driveConnected && docs.length > 0;
  const blocked = on && (busy || !prev || !prev.ok || !prev.ready);

  return (
    <section className={`${bare ? '' : 'card '}space-y-4`} aria-labelledby="sec-sheet">
      <div className="flex items-start justify-between gap-3">
        <div><h2 id="sec-sheet" className="text-base font-semibold text-ink">Simpan ke Spreadsheet</h2>
          <p className="mt-1 text-xs leading-5 text-muted">Tugas ini jadi satu baris di Google Sheets. Deskripsi, PIC, deadline, status, dan link file ikut tercantum.</p></div>
        <label className={`relative inline-flex shrink-0 items-center ${usable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
          <input type="checkbox" name="sheet_on" value="1" checked={on && usable} disabled={!usable} onChange={(e) => { setOn(e.target.checked); setTab(''); setTable(''); setExtra({}); }}
            className="peer sr-only" aria-label="Simpan juga ke Spreadsheet" />
          <span className="h-6 w-11 rounded-full bg-control transition peer-checked:bg-[rgb(var(--primary-deep))] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary" />
          <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
        </label>
      </div>

      {!driveConnected && <p className="rounded-xl bg-sunken p-3 text-xs text-muted">Google Drive belum terhubung. Minta Leader menghubungkannya di <Link href="/settings" className="underline">Settings</Link>.</p>}
      {driveConnected && !docs.length && <p className="rounded-xl bg-sunken p-3 text-xs text-muted">Belum ada Google Sheets di daftar Dokumen. <Link href="/documents" className="underline">Tambahkan dulu</Link>, lalu kembali ke sini.</p>}

      {on && usable && (
        <div className={editorial ? 'space-y-3 border-l-[3px] border-primary bg-primary-soft/40 p-4' : 'space-y-3'}>
          <div><label className="label" htmlFor="sheet_doc">{editorial ? 'Dokumen' : 'Spreadsheet'}</label>
            <select id="sheet_doc" name="sheet_doc" value={doc} onChange={(e) => { setDoc(e.target.value); setTab(''); setTable(''); setExtra({}); }} className="input">
              {docs.map((d) => <option key={d.id} value={d.id}>{d.title} · {d.docType}</option>)}</select></div>
          <div><label className="label" htmlFor="sheet_tab">Tab</label>
            <select id="sheet_tab" name="sheet_tab" value={tab} onChange={(e) => { setTab(e.target.value); setTable(''); setExtra({}); }} disabled={!prev || !prev.ok} className="input">
              {prev && prev.ok ? prev.tabs.map((t) => <option key={t} value={t}>{t}</option>) : <option value="">{busy ? 'Memuat…' : '—'}</option>}</select></div>
          {prev && prev.ok && prev.tables.length > 1 && (
            <div><label className="label" htmlFor="sheet_table">{editorial ? 'Tabel' : 'Tabel di tab ini'}</label>
              <select id="sheet_table" name="sheet_table" value={table} onChange={(e) => { setTable(e.target.value); setExtra({}); }} className="input">
                {prev.tables.map((t) => <option key={t} value={t}>{t}</option>)}</select>
              <p className="mt-1 text-xs text-muted">Tab ini berisi {prev.tables.length} tabel. Tugas masuk ke tabel yang dipilih.</p></div>
          )}
          <div role="status" aria-live="polite" className="text-xs">
            {busy && <p className="text-muted">Memeriksa kolom di sheet…</p>}
            {!busy && prev && !prev.ok && <p className="rounded-xl border border-bad-line bg-bad-soft p-3 text-bad">{prev.error}</p>}
            {!busy && prev && prev.ok && !prev.ready && <p className="rounded-xl border border-bad-line bg-bad-soft p-3 text-bad">{prev.note}</p>}
            {!busy && prev && prev.ok && prev.ready && <div className="space-y-1.5">
              <p className="text-muted">Kolom terdeteksi: <b className="font-semibold text-ink">{prev.recognized.join(', ')}</b>. Kolom lain dibiarkan kosong.</p>
              <p className="text-muted">{prev.note}</p></div>}
          </div>
          {!busy && prev && prev.ok && prev.ready && prev.extras.length > 0 && (
            <fieldset className="space-y-3 rounded-2xl border border-line bg-sunken/60 p-4">
              <legend className="px-1 text-sm font-semibold text-ink">Isian khusus tabel “{prev.table}”</legend>
              <p className="text-xs leading-5 text-muted">Tabel ini punya kolom tambahan. Isi di sini supaya ikut tertulis di baris sheet (boleh dikosongkan).</p>
              {prev.extras.map((x) => (
                <div key={x.key}>
                  <label className="label" htmlFor={`sheet_x_${x.key}`}>{x.label}</label>
                  {x.options?.length
                    ? <select id={`sheet_x_${x.key}`} name={`sheet_x_${x.key}`} value={extra[x.key] ?? ''} onChange={(e) => setExtra({ ...extra, [x.key]: e.target.value })} className="input">
                        <option value="">— pilih —</option>{x.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
                    : x.multiline
                      ? <textarea id={`sheet_x_${x.key}`} name={`sheet_x_${x.key}`} rows={3} maxLength={5000} value={extra[x.key] ?? ''} onChange={(e) => setExtra({ ...extra, [x.key]: e.target.value })} className="input" placeholder={x.key === 'dod' ? 'Kapan tugas ini dianggap selesai?' : 'Apa yang dibutuhkan agar script bisa diimplementasikan?'} />
                      : <input id={`sheet_x_${x.key}`} name={`sheet_x_${x.key}`} maxLength={200} value={extra[x.key] ?? ''} onChange={(e) => setExtra({ ...extra, [x.key]: e.target.value })} className="input" />}
                </div>))}
            </fieldset>)}
          {blocked && !busy && <p className="text-xs text-muted">Perbaiki pilihan di atas, atau matikan tombol ini untuk menyimpan tugas tanpa Spreadsheet.</p>}
        </div>
      )}
    </section>
  );
}
