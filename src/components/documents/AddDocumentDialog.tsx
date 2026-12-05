'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { parseGoogleLink, KIND_LABEL } from '@/lib/documents/link';
import { addDocument, previewDocument, type Preview } from '@/app/(workspace)/documents/actions';

type Mode = 'view' | 'input_output';
const OPTION = 'w-full rounded-2xl border-2 p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

/** Pop-up "Tambah dokumen": tempel link Google Docs / Sheets, jenis dikenali otomatis. */
export default function AddDocumentDialog({ projects, account }: { projects: { id: string; name: string }[]; account: string | null }) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [prev, setPrev] = useState<Preview | null>(null);
  const [checking, setChecking] = useState(false);
  const [title, setTitle] = useState(''); const [titleTouched, setTitleTouched] = useState(false);
  const [project, setProject] = useState('');
  const [mode, setMode] = useState<Mode>('view');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const seq = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => { setLink(''); setPrev(null); setChecking(false); setTitle(''); setTitleTouched(false); setProject(''); setMode('view'); setErr(null); setSaving(false); seq.current++; };
  const close = () => { setOpen(false); reset(); };

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Setelah link berhenti diketik 500 ms: kenali jenis + ambil judul dari Google (server).
  useEffect(() => {
    setErr(null);
    if (!link.trim()) { setPrev(null); setChecking(false); return; }
    if (!parseGoogleLink(link)) { setChecking(false); setPrev({ ok: false, error: 'Link ini bukan Google Docs atau Google Sheets.' }); return; }
    const my = ++seq.current; setChecking(true); setPrev(null);
    const t = setTimeout(async () => {
      let r: Preview;
      try { r = await previewDocument(link); } catch { r = { ok: false, error: 'Tidak bisa memeriksa link. Periksa koneksi internet lalu coba lagi.' }; }
      if (my !== seq.current) return;      // link sudah berubah lagi: abaikan hasil lama
      setChecking(false); setPrev(r);
      if (r.ok) { if (!titleTouched) setTitle(r.title); setMode(r.kind === 'sheet' && r.canIO ? 'input_output' : 'view'); }
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);

  const ok = prev?.ok ? prev : null;
  const submit = async () => {
    if (!ok || !title.trim()) return;
    setSaving(true); setErr(null);
    let r;
    try { r = await addDocument({ link, title, projectId: project || null, mode }); } catch { r = { ok: false as const, error: 'Gagal menyimpan. Coba lagi.' }; }
    if (!r.ok) { setErr(r.error); setSaving(false); return; }
    close(); router.refresh();
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-primary min-h-12 gap-2 rounded-full px-6 text-[15px] font-semibold">
        <Icon name="plus" className="h-4 w-4" />Tambah dokumen
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div role="dialog" aria-modal="true" aria-labelledby={`${uid}-t`} className="max-h-[94vh] w-full max-w-[560px] overflow-y-auto rounded-t-[32px] bg-surface p-6 shadow-2xl sm:rounded-[32px] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={`${uid}-t`} className="text-[26px] font-bold tracking-tight text-ink">Tambah dokumen</h2>
                <p className="mt-1 text-sm text-muted">Tempel link dari Google Docs atau Google Sheets.</p>
              </div>
              <button type="button" onClick={close} aria-label="Tutup" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-muted hover:bg-sunken hover:text-ink"><Icon name="close" className="h-5 w-5" /></button>
            </div>

            <label htmlFor={`${uid}-l`} className="sr-only">Link dokumen</label>
            <input id={`${uid}-l`} ref={input} value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false}
              placeholder="https://docs.google.com/spreadsheets/d/…/edit"
              className="mt-5 h-14 w-full rounded-2xl border-2 border-ink/80 bg-surface px-4 text-[15px] text-ink outline-none placeholder:text-muted/60 focus:border-primary" />
            <div className="mt-3 min-h-[34px]" aria-live="polite">
              {checking && <span className="text-sm text-muted">Memeriksa dokumen…</span>}
              {ok && <span className="inline-flex items-center gap-2 rounded-full bg-primary-light px-3.5 py-1.5 text-sm font-medium text-primary"><span className="h-2 w-2 rounded-full bg-primary" />{KIND_LABEL[ok.kind]} terdeteksi · jenis {ok.docType}</span>}
              {prev && !prev.ok && <p role="alert" className="rounded-2xl bg-bad-soft px-3.5 py-2.5 text-sm text-bad">{prev.error}</p>}
            </div>

            <label htmlFor={`${uid}-n`} className="mb-2 mt-4 block text-sm font-semibold text-ink">Nama tampilan</label>
            <input id={`${uid}-n`} value={title} onChange={(e) => { setTitle(e.target.value); setTitleTouched(true); }} maxLength={200} disabled={!ok}
              className="h-14 w-full rounded-2xl bg-sunken px-4 text-[15px] text-ink outline-none focus:outline-2 focus:outline-primary/40 disabled:opacity-60" />

            <label htmlFor={`${uid}-p`} className="mb-2 mt-5 block text-sm font-semibold text-ink">Project</label>
            <div className="relative">
              <select id={`${uid}-p`} value={project} onChange={(e) => setProject(e.target.value)} disabled={!ok}
                className="h-14 w-full appearance-none rounded-2xl bg-sunken px-4 pr-11 text-[15px] text-ink outline-none focus:outline-2 focus:outline-primary/40 disabled:opacity-60">
                <option value="">Tanpa project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Icon name="chevron" className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
            </div>

            {ok?.kind === 'sheet' && (
              <fieldset className="mt-5">
                <legend className="mb-2 text-sm font-semibold text-ink">Cara menampilkan</legend>
                <div className="space-y-3">
                  <button type="button" onClick={() => setMode('view')} aria-pressed={mode === 'view'} className={`${OPTION} ${mode === 'view' ? 'border-primary bg-primary-light' : 'border-line bg-surface hover:bg-sunken'}`}>
                    <span className="block text-[15px] font-semibold text-ink">Tampilan saja</span>
                    <span className="mt-0.5 block text-sm text-muted">Tabel hanya bisa dibaca, sama seperti di Google Sheets</span>
                  </button>
                  <button type="button" disabled={!ok.canIO} onClick={() => setMode('input_output')} aria-pressed={mode === 'input_output'}
                    className={`${OPTION} disabled:cursor-not-allowed disabled:opacity-50 ${mode === 'input_output' ? 'border-primary bg-primary-light' : 'border-line bg-surface hover:bg-sunken'}`}>
                    <span className={`block text-[15px] font-semibold ${mode === 'input_output' ? 'text-primary' : 'text-ink'}`}>Input &amp; Output</span>
                    <span className="mt-0.5 block text-sm text-muted">{ok.canIO ? 'Status, PIC, dan Deadline bisa diisi dari sini, ringkasan dihitung otomatis' : 'Tidak tersedia: kolom PIC, Deadline, dan Status tidak ditemukan di sheet ini'}</span>
                  </button>
                </div>
              </fieldset>
            )}

            <p className="mt-5 rounded-2xl bg-blue-soft px-4 py-3.5 text-sm leading-6 text-blue">
              Pastikan dokumen dibagikan ke <b>{ok?.account ?? account ?? 'akun Drive yang terhubung'}</b> (akun Drive yang terhubung) agar bisa tampil.
              {ok?.kind === 'sheet' && mode === 'input_output' ? ' Untuk Input & Output, beri akses Editor.' : ''}
            </p>
            {err && <p role="alert" className="mt-3 rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">{err}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={close} className="btn min-h-12 rounded-full border-transparent bg-sunken px-7 font-semibold">Batal</button>
              <button type="button" onClick={submit} disabled={!ok || !title.trim() || saving} className="btn btn-primary min-h-12 rounded-full px-7 font-semibold">{saving ? 'Menambahkan…' : 'Tambahkan'}</button>
            </div>
          </div>
        </div>)}
    </>
  );
}
