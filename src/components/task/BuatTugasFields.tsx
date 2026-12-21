'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';

/** Judul besar bergaya editorial: garis bawah hijau, berubah merah + pesan bila kosong. */
export function JudulField({ serverError }: { serverError?: string }) {
  const [err, setErr] = useState<string | null>(serverError ?? null);
  const id = useId();
  const pesan = 'Judul wajib diisi. Tulis singkat apa yang perlu dikerjakan.';
  return (
    <div className="min-w-0">
      <label htmlFor="title" className="label">Judul</label>
      <input
        id="title" name="title" required maxLength={200} autoFocus autoComplete="off"
        placeholder="Apa yang harus dikerjakan?"
        aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined}
        onInvalid={(e) => { e.preventDefault(); setErr(pesan); }}
        onChange={() => err && setErr(null)}
        className={`mt-1 block w-full border-0 border-b-2 bg-transparent px-0 pb-2 pt-1 font-serif text-h4 leading-snug text-ink placeholder:text-faint focus:outline-none focus:ring-0 md:text-h3 ${err ? 'border-bad' : 'border-primary focus:border-primary-deep'}`} />
      {err && <p id={`${id}-err`} role="alert" className="field-error mt-2">{err}</p>}
    </div>
  );
}

const JAM: string[] = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

/** Tenggat = tanggal + jam (WIB). Terkirim sebagai satu field `due` berformat datetime-local. */
export function TenggatField({ defaultDate = '', defaultTime = '17:00' }: { defaultDate?: string; defaultTime?: string }) {
  const [tgl, setTgl] = useState(defaultDate);
  const [jam, setJam] = useState(defaultTime);
  const opsi = JAM.includes(jam) ? JAM : [...JAM, jam].sort();
  return (
    <div>
      <span className="label" id="lbl-tenggat">Tenggat <span className="font-normal text-faint">(WIB)</span></span>
      <div className="mt-1 grid grid-cols-[minmax(0,1fr)_112px] gap-2" role="group" aria-labelledby="lbl-tenggat">
        <input type="date" aria-label="Tanggal tenggat" value={tgl} onChange={(e) => setTgl(e.target.value)} className="input" />
        <select aria-label="Jam tenggat" value={jam} onChange={(e) => setJam(e.target.value)} disabled={!tgl} className="input">
          {opsi.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
      </div>
      <input type="hidden" name="due" value={tgl ? `${tgl}T${jam}` : ''} />
    </div>
  );
}

export type Anggota = { id: string; nama: string; email: string; role: string };
const ROLE: Record<string, string> = { leader: 'Leader', management: 'Management', member: 'Member' };

/** PIC: chip anggota terpilih + dropdown pencarian. Terkirim sebagai beberapa field `assignees`. */
export function PicPicker({ anggota }: { anggota: Anggota[] }) {
  const [pilih, setPilih] = useState<string[]>([]);
  const [buka, setBuka] = useState(false);
  const [cari, setCari] = useState('');
  const kotak = useRef<HTMLDivElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!buka) return;
    const klik = (e: MouseEvent) => { if (!kotak.current?.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setBuka(false); tombol.current?.focus(); } };
    document.addEventListener('mousedown', klik); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', klik); document.removeEventListener('keydown', esc); };
  }, [buka]);

  const byId = useMemo(() => new Map(anggota.map((a) => [a.id, a])), [anggota]);
  const hasil = anggota.filter((a) => `${a.nama} ${a.email}`.toLowerCase().includes(cari.trim().toLowerCase()));
  const toggle = (id: string) => setPilih((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div ref={kotak} className="relative">
      <span className="label" id="lbl-pic">PIC</span>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {pilih.map((id) => { const a = byId.get(id); if (!a) return null; return (
          <span key={id} className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface pl-1 pr-1 text-sm text-ink">
            <Avatar name={a.nama} size="sm" className="!h-7 !w-7 !text-[11px]" />
            <span className="max-w-[9rem] truncate">{a.nama.split(' ')[0]}</span>
            <button type="button" onClick={() => toggle(id)} aria-label={`Hapus ${a.nama}`}
              className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-bad">
              <Icon name="close" className="h-3.5 w-3.5" /></button>
            <input type="hidden" name="assignees" value={id} />
          </span>); })}
        <button ref={tombol} type="button" aria-haspopup="listbox" aria-expanded={buka} aria-labelledby="lbl-pic" onClick={() => setBuka((b) => !b)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-control px-3.5 text-sm font-medium text-primary-dark transition-colors hover:border-primary hover:bg-primary-soft">
          <Icon name="plus" className="h-3.5 w-3.5" />Tambah PIC</button>
      </div>
      {buka && (
        <div className="absolute left-0 right-0 z-20 mt-2 rounded-lg border border-line bg-surface p-2 shadow-pop">
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input autoFocus value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari anggota" aria-label="Cari anggota"
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} className="input !min-h-10 !pl-9" />
          </div>
          <ul role="listbox" aria-multiselectable="true" aria-label="Anggota tim" className="mt-2 max-h-60 overflow-y-auto">
            {hasil.map((a) => { const on = pilih.includes(a.id); return (
              <li key={a.id} role="option" aria-selected={on}>
                <button type="button" onClick={() => toggle(a.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-sunken">
                  <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${on ? 'border-primary-deep bg-primary-deep text-on-primary' : 'border-control bg-surface'}`}>
                    {on && <Icon name="check" className="h-3 w-3" />}</span>
                  <Avatar name={a.nama} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{a.nama}</span>
                  <span className="shrink-0 text-xs text-muted">{ROLE[a.role] ?? a.role}</span>
                </button>
              </li>); })}
            {!hasil.length && <li className="px-2 py-4 text-center text-sm text-muted">{anggota.length ? 'Tidak ada anggota yang cocok.' : 'Belum ada anggota aktif. Undang lewat halaman Team.'}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
