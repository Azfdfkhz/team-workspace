'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { formatDateId, parseDateId } from '@/lib/documents/dates-id';
import { summarizeIO, summarizeNoStatus, statusTone, type IOEdit, type IOField, type IOModel, type IORow, type Tone } from '@/lib/documents/sheet-model';
import { saveSheetEdits } from '@/app/(workspace)/documents/actions';

const PAGE = 12;
const TONE_CLS: Record<Tone, string> = { ok: 'bg-ok-soft text-ok', progress: 'bg-indigo-soft text-indigo', todo: 'bg-warn-soft text-warn', other: 'bg-neutral-soft text-ink', unset: 'bg-surface text-muted' };
const TONE_DOT: Record<Tone, string> = { ok: 'bg-ok', progress: 'bg-indigo', todo: 'bg-warn', other: 'bg-muted', unset: 'bg-line-strong' };
const FIELD = 'h-11 w-full rounded-2xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-primary';

function Select({ value, options, label, cls = '', onChange }: { value: string; options: string[]; label: string; cls?: string; onChange: (v: string) => void }) {
  const extra = value && !options.some((o) => o.toLowerCase() === value.toLowerCase()) ? value : null;   // nilai di sheet yang tidak ada di dropdown tetap terlihat
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${FIELD} min-w-[7.5rem] cursor-pointer appearance-none pr-8 ${cls}`}>
        <option value="">— pilih —</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        {extra && <option value={extra}>{extra} (tidak valid)</option>}
      </select>
      <Icon name="chevron" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
    </div>
  );
}

/** Kolom Kategori tanpa dropdown di sheet: teks bebas (disimpan saat kotak ditinggalkan). */
function TextField({ value, label, onChange, cls = '' }: { value: string; label: string; onChange: (v: string) => void; cls?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input aria-label={label} placeholder="Kategori" maxLength={200} value={draft ?? value} onChange={(e) => setDraft(e.target.value)}
    onBlur={(e) => { setDraft(null); onChange(e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    className={`${FIELD} min-w-[9rem] placeholder:text-muted/70 ${cls}`} />;
}

function DateField({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const commit = (txt: string) => {
    setDraft(null);
    if (!txt.trim()) { setBad(false); onChange(''); return; }
    const iso = parseDateId(txt);
    if (!iso) { setBad(true); return; }       // dibiarkan: nilai lama tetap, kotak diberi tanda merah
    setBad(false); onChange(formatDateId(iso));
  };
  return (
    <div className="relative">
      <input aria-label={label} aria-invalid={bad || undefined} placeholder="Tanggal" value={draft ?? value} onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className={`${FIELD} min-w-[9rem] pr-10 placeholder:text-muted/70 ${bad ? 'border-bad' : ''}`} />
      <button type="button" aria-label={`Pilih tanggal: ${label}`} onClick={() => { try { picker.current?.showPicker(); } catch { picker.current?.focus(); } }}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-muted hover:bg-sunken hover:text-ink"><Icon name="calendar" className="h-4 w-4" /></button>
      <input ref={picker} type="date" tabIndex={-1} aria-hidden className="pointer-events-none absolute right-2 top-0 h-0 w-0 opacity-0"
        onChange={(e) => { if (e.target.value) { setBad(false); setDraft(null); onChange(formatDateId(e.target.value)); } }} />
    </div>
  );
}

export default function SheetIO({ docId, tab, io, noun }: { docId: string; tab: string; io: IOModel; noun: string }) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const key = (r: number, f: IOField) => `${r}:${f}`;
  const val = (r: IORow, f: IOField) => edits[key(r.row, f)] ?? r[f];
  const set = (r: IORow, f: IOField, v: string) => {
    setMsg(null);
    setEdits((p) => { const n = { ...p }; if (v === r[f]) delete n[key(r.row, f)]; else n[key(r.row, f)] = v; return n; });
  };
  const dirty = Object.keys(edits).length;
  const sum = io.hasStatus
    ? summarizeIO(io.rows.map((r) => ({ status: val(r, 'status') })), io.statusOptions, io.statusFromDropdown)
    : summarizeNoStatus(io.rows.map((r) => ({ pic: val(r, 'pic'), deadline: val(r, 'deadline'), category: val(r, 'category') })), io.categoryOptions);   // tabel Script: tanpa Status
  const pages = Math.max(1, Math.ceil(io.rows.length / PAGE));
  const slice = io.rows.slice(page * PAGE, page * PAGE + PAGE);
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  const save = async () => {
    const byRow = new Map(io.rows.map((r) => [r.row, r]));
    const list: IOEdit[] = Object.entries(edits).map(([k, value]) => {
      const [row, field] = k.split(':'); const r = byRow.get(Number(row))!;
      return { row: Number(row), field: field as IOField, value, from: r[field as IOField] };
    });
    setSaving(true); setMsg(null);
    let res;
    try { res = await saveSheetEdits(docId, tab, list, io.title); } catch { res = { ok: false as const, error: 'Gagal menyimpan. Periksa koneksi lalu coba lagi.' }; }
    setSaving(false);
    if (res.ok) { setEdits({}); setMsg({ ok: true, text: res.saved ? `${res.saved} sel tersimpan ke Google Sheets.` : 'Tidak ada sel yang perlu ditulis.' }); router.refresh(); }
    else setMsg({ ok: false, text: res.error });
  };

  const R = 48; const C = 2 * Math.PI * R;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="card rounded-3xl p-6" aria-label="Isi sel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-sm">
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-ink">
            <li className="flex items-center gap-2"><span aria-hidden className="h-3.5 w-3.5 rounded-full border border-line-strong" />Input (bisa diisi)</li>
            <li className="flex items-center gap-2"><span aria-hidden className="h-3.5 w-3.5 rounded-full border border-line bg-sunken" />Terkunci</li>
            <li className="flex items-center gap-2"><span aria-hidden className="h-3.5 w-3.5 rounded-full border-2 border-primary" />Output (otomatis)</li>
          </ul>
          <div className="flex items-center gap-2 text-muted">
            <span>{io.rows.length ? `${page * PAGE + 1}–${Math.min(io.rows.length, page * PAGE + PAGE)}` : '0'} dari {io.rows.length} {noun}</span>
            {pages > 1 && <>
              <button type="button" aria-label="Halaman sebelumnya" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn btn-icon btn-sm disabled:opacity-30"><Icon name="left" className="h-4 w-4" /></button>
              <button type="button" aria-label="Halaman berikutnya" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="btn btn-icon btn-sm disabled:opacity-30"><Icon name="right" className="h-4 w-4" /></button>
            </>}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[680px] text-sm">
            <thead><tr><th className="w-10">No</th><th>{io.nameLabel}</th><th>Link</th><th>PIC</th><th>Deadline</th><th>{io.hasStatus ? 'Status' : 'Kategori'}</th></tr></thead>
            <tbody>
              {slice.map((r, i) => {
                const st = val(r, 'status'); const tone = st ? statusTone(st) : 'unset';
                const known = io.statusOptions.some((o) => o.toLowerCase() === st.toLowerCase());
                return (
                  <tr key={r.row}>
                    <td className="text-muted">{r.no || page * PAGE + i + 1}</td>
                    <td className="max-w-[22rem]">
                      <span className="font-semibold text-ink">{r.name}</span>
                      {r.details.length > 0 && (
                        <dl className="mt-1.5 space-y-1 text-sm leading-5 text-muted">
                          {r.details.filter((d) => !/^https?:\/\//i.test(d.value)).map((d) => (
                            <div key={d.label} className="line-clamp-2 break-words" title={d.value}><dt className="inline font-medium text-ink/70">{d.label}: </dt><dd className="inline">{d.value}</dd></div>))}
                        </dl>)}
                    </td>
                    <td><div className="flex flex-col items-start gap-1">{r.details.filter((d) => /^https?:\/\//i.test(d.value)).map((d) => (
                      <a key={d.label} href={d.value.split('\n')[0]} target="_blank" rel="noopener noreferrer" className="btn btn-sm whitespace-nowrap" title={d.label}>Buka link</a>))}</div></td>
                    <td><Select label={`PIC ${r.name}`} value={val(r, 'pic')} options={io.picOptions} onChange={(v) => set(r, 'pic', v)} cls={edits[key(r.row, 'pic')] !== undefined ? 'border-primary' : ''} /></td>
                    <td><DateField label={`Deadline ${r.name}`} value={val(r, 'deadline')} onChange={(v) => set(r, 'deadline', v)} /></td>
                    <td>{io.hasStatus
                      ? <Select label={`Status ${r.name}`} value={st} options={io.statusOptions} onChange={(v) => set(r, 'status', v)}
                          cls={`${st && known ? `${TONE_CLS[tone]} border-transparent font-semibold` : ''} ${edits[key(r.row, 'status')] !== undefined ? 'ring-2 ring-primary/40' : ''}`} />
                      : io.categoryFromDropdown
                        ? <Select label={`Kategori ${r.name}`} value={val(r, 'category')} options={io.categoryOptions} onChange={(v) => set(r, 'category', v)} cls={edits[key(r.row, 'category')] !== undefined ? 'border-primary' : ''} />
                        : <TextField label={`Kategori ${r.name}`} value={val(r, 'category')} onChange={(v) => set(r, 'category', v)} cls={edits[key(r.row, 'category')] !== undefined ? 'border-primary' : ''} />}</td>
                  </tr>);
              })}
              {!slice.length && <tr><td colSpan={6} className="py-10 text-center text-muted">Belum ada baris data di bawah judul kolom.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="space-y-5" aria-label="Ringkasan">
        <section className="rounded-3xl border border-ok/20 bg-ok-soft p-6">
          <div className="flex items-center gap-5">
            <div className="relative h-[112px] w-[112px] shrink-0">
              <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" aria-hidden>
                <circle cx="56" cy="56" r={R} fill="none" strokeWidth="9" className="stroke-primary/15" />
                <circle cx="56" cy="56" r={R} fill="none" strokeWidth="9" strokeLinecap="round" className="stroke-primary transition-[stroke-dashoffset] duration-500" strokeDasharray={C} strokeDashoffset={C * (1 - sum.percent / 100)} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-ink">{sum.percent}%</span>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">Output otomatis</p>
              <p className="mt-1 text-xl font-bold leading-tight text-ink">{io.hasStatus ? `${Noun} selesai` : `${Noun} terisi lengkap`}</p>
              <p className="mt-1 text-sm text-muted">{io.hasStatus ? '' : 'PIC dan deadline sudah diisi, '}dari {sum.total} {noun}</p>
            </div>
          </div>
          <ul className="mt-5 space-y-3 border-t border-ok/20 pt-4 text-sm">
            {sum.counts.map((c) => (
              <li key={c.label} className="flex items-center gap-3 text-ink"><span aria-hidden className={`h-2.5 w-2.5 rounded-full ${TONE_DOT[c.tone]}`} />{c.label}<span className="ml-auto font-bold">{c.count}</span></li>))}
          </ul>
        </section>

        <section className="card rounded-3xl p-6">
          <h2 className="text-lg font-bold text-ink">Sel yang dikenali</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1.5 font-medium text-primary"><span className="h-2 w-2 rounded-full bg-primary" />Input</span>
            {([['pic', 'PIC'], ['deadline', 'Deadline'], io.hasStatus ? ['status', 'Status'] : ['category', 'Kategori']] as [keyof IOModel['ranges'], string][]).map(([f, l]) => <span key={f} className="rounded-full bg-sunken px-3 py-1.5 text-ink">{io.ranges[f]} {l}</span>)}
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">{io.hasStatus ? 'Dikenali otomatis dari dropdown Status dan kolom PIC dan Deadline.' : 'Tabel ini tidak punya kolom Status, jadi yang bisa diisi: PIC, Deadline, dan Kategori. Kolom lain (Deskripsi, Definition of Done, dst.) tampil di bawah nama dan diubah lewat Google Sheets.'} Sheet tidak punya rumus, jadi ringkasan dihitung oleh website.</p>
        </section>

        {sum.invalidStatus > 0 && (
          <p role="status" className="rounded-3xl border border-warn/25 bg-warn-soft px-5 py-4 text-sm leading-6 text-warn">
            {sum.invalidStatus} sel Status berisi nilai yang bukan status (mis. tanggal). Rapikan di Sheets agar hitungan akurat.
          </p>)}
      </aside>

      <div className="card sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-3xl px-6 py-4 shadow-pop md:bottom-4 lg:col-span-2">
        <p role="status" className={`text-sm ${msg ? (msg.ok ? 'text-ok' : 'text-bad') : 'text-muted'}`}>{msg ? msg.text : dirty ? `${dirty} sel diubah, belum disimpan` : 'Belum ada perubahan'}</p>
        <div className="flex gap-3">
          <button type="button" className="btn min-h-11 rounded-full px-6 font-semibold" disabled={!dirty || saving} onClick={() => { setEdits({}); setMsg(null); }}>Batalkan</button>
          <button type="button" className="btn btn-primary min-h-11 rounded-full px-6 font-semibold" disabled={!dirty || saving} onClick={save}>{saving ? 'Menyimpan…' : 'Simpan ke Google Sheets'}</button>
        </div>
      </div>
    </div>
  );
}
