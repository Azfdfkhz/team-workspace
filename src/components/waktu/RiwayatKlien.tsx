'use client';
// Interaksi halaman Riwayat Waktu: tombol "Catat manual", menu "…" per baris (ubah / catatan / hapus) dan dialognya.
import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-dom';
import Icon from '@/components/Icon';
import PendingButton from '@/components/PendingButton';
import ConfirmAction from '@/components/ConfirmAction';
import { catatManual, hapusSesi, simpanCatatan, ubahManual, type Hasil } from '@/app/(workspace)/time/actions';

export type OpsiTugas = { id: string; judul: string; project: string | null };
export type DataManual = { id: string; task: string; tanggal: string; mulai: string; selesai: string; catatan: string };
const awal: Hasil = {};
const isian = 'block min-h-11 w-full rounded-xl border border-control bg-surface px-3.5 text-base text-ink hover:border-faint focus-visible:border-primary';

function Dialog({ terbuka, tutup, judul, children }: { terbuka: boolean; tutup: () => void; judul: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (!d) return; if (terbuka && !d.open) d.showModal(); if (!terbuka && d.open) d.close(); }, [terbuka]);
  return (
    <dialog ref={ref} aria-label={judul} onClose={tutup} onClick={(e) => { if (e.target === ref.current) tutup(); }}
      className="m-auto w-[min(94vw,480px)] rounded-dialog border border-line bg-surface p-6 text-ink shadow-pop backdrop:bg-ink/40">
      <h2 className="font-serif text-2xl font-normal text-ink">{judul}</h2>
      {terbuka && children}
    </dialog>);
}

/** Dialog catat/ubah waktu manual. Tanggal dan jam dibaca sebagai WIB oleh server. */
export function DialogManual({ terbuka, tutup, tugas, hariIni, data }: { terbuka: boolean; tutup: () => void; tugas: OpsiTugas[]; hariIni: string; data?: DataManual }) {
  const aksi = data ? ubahManual.bind(null, data.id) : catatManual;
  const [hasil, kirim] = useFormState(aksi, awal);
  useEffect(() => { if (hasil.ok) tutup(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [hasil]);
  return (
    <Dialog terbuka={terbuka} tutup={tutup} judul={data ? 'Ubah catatan manual' : 'Catat waktu manual'}>
      <form action={kirim} className="mt-4 space-y-4">
        <label className="block text-sm font-medium text-ink">Tugas
          <select name="task" required defaultValue={data?.task ?? ''} className={`${isian} mt-1.5`}>
            <option value="" disabled>Pilih tugas…</option>
            {tugas.map((t) => <option key={t.id} value={t.id}>{t.judul}{t.project ? ` · ${t.project}` : ''}</option>)}
          </select></label>
        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-3 block text-sm font-medium text-ink sm:col-span-1">Tanggal<input type="date" name="tanggal" required max={hariIni} defaultValue={data?.tanggal ?? hariIni} className={`${isian} mt-1.5`} /></label>
          <label className="col-span-3 block text-sm font-medium text-ink sm:col-span-1 sm:col-start-auto">Mulai<input type="time" name="mulai" required defaultValue={data?.mulai ?? ''} className={`${isian} mt-1.5`} /></label>
          <label className="col-span-3 block text-sm font-medium text-ink sm:col-span-1">Selesai<input type="time" name="selesai" required defaultValue={data?.selesai ?? ''} className={`${isian} mt-1.5`} /></label>
        </div>
        <label className="block text-sm font-medium text-ink">Catatan <span className="font-normal text-faint">(opsional)</span>
          <textarea name="catatan" rows={3} maxLength={2000} defaultValue={data?.catatan ?? ''} className={`${isian} mt-1.5 py-3`} /></label>
        {hasil.error && <p role="alert" className="rounded-xl border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-bad">{hasil.error}</p>}
        <p className="text-xs leading-5 text-faint">Waktu dibaca sebagai WIB. Catatan manual masuk ke total waktu dan Insights, ditandai “Manual”.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn rounded-full px-5" onClick={tutup}>Batal</button>
          <PendingButton pendingText="Menyimpan…" className="btn btn-primary rounded-full px-5">Simpan</PendingButton>
        </div>
      </form>
    </Dialog>);
}

export function TombolCatatManual({ tugas, hariIni }: { tugas: OpsiTugas[]; hariIni: string }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setBuka(true)} className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-deep px-6 text-base font-semibold text-on-primary transition-colors hover:bg-forest"><Icon name="plus" className="h-4 w-4" />Catat manual</button>
      <DialogManual terbuka={buka} tutup={() => setBuka(false)} tugas={tugas} hariIni={hariIni} />
    </>);
}

function DialogCatatan({ terbuka, tutup, id, awalTeks }: { terbuka: boolean; tutup: () => void; id: string; awalTeks: string }) {
  const [teks, setTeks] = useState(awalTeks); const [err, setErr] = useState(''); const [proses, setProses] = useState(false);
  useEffect(() => { if (terbuka) { setTeks(awalTeks); setErr(''); } }, [terbuka, awalTeks]);
  return (
    <Dialog terbuka={terbuka} tutup={tutup} judul="Catatan sesi">
      <form className="mt-4 space-y-4" onSubmit={async (e) => { e.preventDefault(); setProses(true); const r = await simpanCatatan(id, teks); setProses(false); if (r.ok) tutup(); else setErr(r.error ?? 'Gagal menyimpan.'); }}>
        <textarea value={teks} onChange={(e) => setTeks(e.target.value)} rows={5} maxLength={2000} aria-label="Catatan sesi" placeholder="Tulis apa yang dikerjakan atau hambatan yang muncul." className={`${isian} py-3`} />
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn rounded-full px-5" onClick={tutup}>Batal</button><button disabled={proses} className="btn btn-primary rounded-full px-5">{proses ? 'Menyimpan…' : 'Simpan'}</button></div>
      </form>
    </Dialog>);
}

/** Menu "…" pada satu baris sesi. Sesi timer: hanya catatan + hapus. Catatan manual: ubah penuh + hapus. */
export function MenuSesi({ id, manual, berjalan, catatan, data, tugas, hariIni, judul }: { id: string; manual: boolean; berjalan: boolean; catatan: string; data?: DataManual; tugas: OpsiTugas[]; hariIni: string; judul: string }) {
  const [buka, setBuka] = useState(false); const [dlg, setDlg] = useState<'ubah' | 'catatan' | null>(null); const wadah = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!buka) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setBuka(false); };
    const k2 = (e: MouseEvent) => { if (!wadah.current?.contains(e.target as Node)) setBuka(false); };
    document.addEventListener('keydown', k); document.addEventListener('mousedown', k2);
    return () => { document.removeEventListener('keydown', k); document.removeEventListener('mousedown', k2); };
  }, [buka]);
  const item = 'flex w-full items-center rounded-lg px-3 py-2.5 text-left text-sm text-ink hover:bg-sunken';
  return (
    <div ref={wadah} className="relative">
      <button type="button" aria-label={`Menu sesi ${judul}`} aria-haspopup="menu" aria-expanded={buka} onClick={() => setBuka(!buka)} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink"><Icon name="more" className="h-5 w-5" /></button>
      {buka && (
        <div role="menu" className="absolute right-0 top-11 z-20 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          {manual && <button role="menuitem" type="button" className={item} onClick={() => { setBuka(false); setDlg('ubah'); }}>Ubah catatan waktu</button>}
          <button role="menuitem" type="button" className={item} onClick={() => { setBuka(false); setDlg('catatan'); }}>{catatan ? 'Ubah catatan' : 'Tambah catatan'}</button>
          {!berjalan && <div role="none"><ConfirmAction action={hapusSesi.bind(null, id, '/time')} title="Hapus sesi ini?" message="Sesi dihapus dari Riwayat Waktu dan ikut keluar dari ringkasan serta Insights. Gunakan untuk koreksi, misalnya timer yang lupa dimatikan. Tindakan ini tidak bisa dibatalkan."
            confirmLabel="Ya, hapus sesi" pendingText="Menghapus…" triggerLabel="Hapus sesi ini" triggerClassName={`${item} !text-bad hover:!bg-bad-soft`} trigger="Hapus" /></div>}
        </div>)}
      {data && <DialogManual terbuka={dlg === 'ubah'} tutup={() => setDlg(null)} tugas={tugas} hariIni={hariIni} data={data} />}
      <DialogCatatan terbuka={dlg === 'catatan'} tutup={() => setDlg(null)} id={id} awalTeks={catatan} />
    </div>);
}
