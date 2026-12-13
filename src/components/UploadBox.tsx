'use client';
// Kotak upload file untuk form "Submit untuk review": semua jenis file, ukuran berapa pun.
// File langsung diunggah ke Google Drive begitu dipilih (dengan bar progres); tombol Submit
// hanya mengirim "bukti upload"-nya, bukan isi file.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useFormStatus } from 'react-dom';
import { removeFromDrive, uploadToDrive } from '@/lib/upload-client';
import { loadPending, removePending, sameFile, savePending, type Pending } from '@/lib/upload-resume';
import Icon from '@/components/Icon';

// ── Penghitung kecil yang dipakai bersama FileUploader dan SubmitButton: berapa file sedang diunggah ──
let sedangUnggah = 0;
const pendengar = new Set<() => void>();
const ubah = (d: number) => { sedangUnggah += d; pendengar.forEach((f) => f()); };
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
const useSibuk = () => useSyncExternalStore(langganan, () => sedangUnggah, () => 0) > 0;

type Item = {
  key: string; file: File; status: 'antri' | 'unggah' | 'selesai' | 'gagal';
  sent: number; receipt?: string; error?: string; ctrl: AbortController;
  lanjut?: boolean;   // melanjutkan upload yang sebelumnya terputus (tiketnya ditemukan di browser)
};

const ukuran = (n: number) => n < 1024 ** 2 ? `${Math.max(1, Math.round(n / 1024))} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`;

export function FileUploader({ taskId }: { taskId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const ref = useRef<Item[]>([]);               // salinan terbaru (dipakai di dalam proses async)
  const antrian = useRef<Promise<void>>(Promise.resolve());   // file diunggah satu per satu
  const sibuk = useSibuk();
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);       // sedang menyeret file di atas kotak
  const [tertunda, setTertunda] = useState<Pending[]>([]);   // upload yang terputus sebelumnya, bisa dilanjutkan
  const muat = () => setTertunda(loadPending(taskId));
  useEffect(() => { muat(); }, [taskId]);   // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: string, patch: Partial<Item>) => {
    ref.current = ref.current.map((i) => (i.key === key ? { ...i, ...patch } : i));
    setItems(ref.current);
  };

  const unggah = (it: Item) => {
    antrian.current = antrian.current.then(async () => {
      if (it.ctrl.signal.aborted) return;
      ubah(1); set(it.key, { status: 'unggah' });
      // Ada tiket dari upload sebelumnya untuk file yang sama persis? Lanjutkan dari bagian yang sudah diterima Google.
      let cur: Pending | undefined = loadPending(taskId).find((p) => sameFile(p, it.file));
      try {
        const receipt = await uploadToDrive(it.file, {
          taskId, signal: it.ctrl.signal, resumeToken: cur?.token,
          onToken: (token) => { cur = { token, name: it.file.name, size: it.file.size, modified: it.file.lastModified, sent: 0, createdAt: Date.now() }; savePending(taskId, cur); muat(); },
          onProgress: (sent) => { set(it.key, { sent }); if (cur) { cur = { ...cur, sent }; savePending(taskId, cur); } },
        });
        removePending(taskId, it.file); muat();
        set(it.key, { status: 'selesai', receipt, sent: it.file.size });
      } catch (e) {
        // Gagal/terputus: tiket SENGAJA dibiarkan tersimpan supaya bisa dilanjutkan nanti.
        if (!it.ctrl.signal.aborted) set(it.key, { status: 'gagal', error: e instanceof Error ? e.message : 'Upload gagal.' });
      } finally { ubah(-1); }
    });
  };

  const pilih = (list: FileList | null) => {
    if (!list?.length) return;
    const baru: Item[] = Array.from(list).map((file) => ({ key: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file, status: 'antri', sent: 0, ctrl: new AbortController(), lanjut: loadPending(taskId).some((p) => sameFile(p, file)) }));
    ref.current = [...ref.current, ...baru]; setItems(ref.current);
    baru.forEach(unggah);
  };

  const hapus = async (it: Item) => {
    it.ctrl.abort();
    if (it.status !== 'selesai') { removePending(taskId, it.file); muat(); }   // dibatalkan sengaja -> tidak perlu dilanjutkan
    if (it.status === 'selesai' && it.receipt) { try { await removeFromDrive(it.receipt); } catch { /* biarkan: file tetap di folder tugas */ } }
    ref.current = ref.current.filter((i) => i.key !== it.key); setItems(ref.current);
  };

  // Peringatan bila halaman ditutup saat upload masih berjalan.
  useEffect(() => {
    if (!sibuk) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [sibuk]);
  // Keluar dari halaman: hentikan upload yang masih jalan.
  useEffect(() => () => ref.current.forEach((i) => i.ctrl.abort()), []);

  const buka = () => inputRef.current?.click();
  const sisa = tertunda.filter((p) => !items.some((i) => sameFile(p, i.file)));   // yang belum dipilih ulang
  return (
    <div className="space-y-3">
      {/* Kotak seret-lepas sesuai desain. Input file TANPA atribut name: isi file tidak ikut terkirim bersama form. */}
      <div
        role="button" tabIndex={0} aria-label="Seret file ke sini atau pilih file"
        onClick={buka}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pilih(e.dataTransfer.files); }}
        className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-4 text-left transition ${over ? 'border-primary bg-primary-soft' : 'border-line-strong bg-sunken/50 hover:bg-sunken'}`}>
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-muted"><Icon name="upload" className="h-5 w-5" /></span>
        <span className="min-w-0">
          <span className="block text-sm text-ink">Seret file ke sini atau <span className="font-semibold text-primary-deep">pilih file</span></span>
          <span className="block text-xs leading-5 text-faint">Semua jenis dan ukuran, disimpan di Google Drive</span>
        </span>
      </div>
      {sisa.length > 0 && (
        <div role="status" className="rounded-2xl border border-line bg-primary-soft/50 p-3 text-xs leading-5">
          <p className="font-semibold text-ink">Ada upload yang belum selesai</p>
          <p className="mt-0.5 text-muted">Pilih lagi file yang sama (nama, ukuran, dan tanggal ubah harus sama) untuk melanjutkan; bagian yang sudah terkirim tidak diulang.</p>
          <ul className="mt-2 space-y-1.5">
            {sisa.map((p) => (
              <li key={`${p.name}-${p.size}-${p.modified}`} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-ink" title={p.name}>{p.name} · {p.size ? Math.min(100, Math.round((p.sent / p.size) * 100)) : 0}% terkirim</span>
                <button type="button" className="btn btn-sm shrink-0" onClick={() => { removePending(taskId, { name: p.name, size: p.size, lastModified: p.modified }); muat(); }}>Buang</button>
              </li>))}
          </ul>
        </div>)}
      <input ref={inputRef} type="file" multiple tabIndex={-1} className="sr-only" aria-label="Pilih file" onChange={(e) => { pilih(e.target.files); e.target.value = ''; }} />
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it) => {
            const pct = it.file.size ? Math.min(100, Math.round((it.sent / it.file.size) * 100)) : 100;
            return (
              <li key={it.key} className="rounded-xl border border-line bg-sunken p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{it.file.name}</p>
                    <p className={`text-xs ${it.status === 'gagal' ? 'text-bad' : it.status === 'selesai' ? 'text-ok' : 'text-muted'}`}>
                      {it.status === 'antri' && `Menunggu giliran · ${ukuran(it.file.size)}`}
                      {it.status === 'unggah' && `${it.lanjut ? 'Melanjutkan upload… ' : 'Mengunggah… '}${pct}% · ${ukuran(it.sent)} dari ${ukuran(it.file.size)}`}
                      {it.status === 'selesai' && `Tersimpan di Google Drive · ${ukuran(it.file.size)}`}
                      {it.status === 'gagal' && (it.error ?? 'Upload gagal.')}
                    </p>
                  </div>
                  <button type="button" className="btn btn-sm shrink-0" onClick={() => hapus(it)}>
                    {it.status === 'unggah' || it.status === 'antri' ? 'Batal' : 'Hapus'}
                  </button>
                </div>
                {(it.status === 'unggah' || it.status === 'antri') && (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-skeleton" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${pct}%` }} />
                  </div>
                )}
                {it.status === 'selesai' && it.receipt && <input type="hidden" name="receipt" value={it.receipt} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Tombol Submit: nonaktif selama ada file yang masih diunggah (juga mencegah Submit lewat tombol Enter). */
export function SubmitButton({ label, className = 'btn btn-primary' }: { label: string; className?: string }) {
  const sibuk = useSibuk();
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={sibuk || pending}>
      {sibuk ? 'Menunggu upload selesai…' : pending ? 'Mengirim…' : label}
    </button>
  );
}