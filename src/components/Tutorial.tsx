'use client';
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import Icon from './Icon';

/* ───────────────────────────────────────────────────────────────
   TUTORIAL "SOROT": menyorot menu/tombol ASLI di layar dan menjelaskan fungsinya.
   - Tidak mengubah komponen lain: elemen dicari lewat selector yang sudah ada di halaman.
   - Kalau elemen tidak terlihat (mis. menu desktop saat di HP), kartu penjelasan tampil di tengah.
   - Selalu bisa dilewati (tombol "Lewati", Esc) dan dibuka lagi dari Pengaturan.
   ─────────────────────────────────────────────────────────────── */

type Poin = { judul: string; isi: string };
type Langkah = { ikon: string; judul: string; isi: string; poin?: Poin[]; target?: string[] };
type Peran = 'mgr' | 'member';

// Selector menu (desktop dulu, lalu bar bawah HP). Elemen pertama yang terlihat dipakai.
const MENU = (href: string) => [`nav[aria-label="Navigasi utama"] a[href="${href}"]`, `nav[aria-label="Navigasi bawah"] a[href="${href}"]`];
const T = {
  dashboard: MENU('/'), saya: MENU('/my-tasks'), semua: MENU('/tasks'), kalender: MENU('/calendar'), dokumen: MENU('/documents'),
  project: ['nav[aria-label="Project"]'], workspace: ['nav[aria-label="Workspace"]'], atas: ['main > header'],
};

const SAMBUTAN: Langkah = { ikon: 'dashboard', judul: 'Selamat datang di Teamspace', isi: 'Ini ruang kerja tim kamu: tugas, deadline, dan dokumen ada di satu tempat. Panduan singkat ini menyorot tiap menu dan menjelaskan fungsinya. Kamu bisa melewatinya kapan saja.' };
const DASHBOARD: Langkah = { ikon: 'dashboard', judul: 'Dashboard', target: T.dashboard, isi: 'Ringkasan kondisi tim dalam sekali lihat.', poin: [
  { judul: 'Angka', isi: 'tugas aktif, menunggu review, butuh revisi, dan terlambat.' }, { judul: 'Up next', isi: 'deadline terdekat.' }, { judul: 'Aktivitas tim', isi: 'kejadian terbaru.' }] };
const KALENDER: Langkah = { ikon: 'calendar', judul: 'Kalender', target: T.kalender, isi: 'Semua deadline di satu kalender.', poin: [
  { judul: 'Bulan / Pekan / Agenda', isi: 'ganti cara melihat.' }, { judul: 'Panah ‹ ›', isi: 'pindah bulan atau pekan.' }, { judul: 'Agenda hari ini', isi: 'tugas yang perlu ditangani, lengkap dengan tombol aksinya.' }] };
const DOKUMEN: Langkah = { ikon: 'file', judul: 'Dokumen', target: T.dokumen, isi: 'Dokumen tim (Google Docs dan Sheets) dari Google Drive tim.', poin: [
  { judul: 'Tambah dokumen', isi: 'tempel tautan Google Docs atau Sheets.' }, { judul: 'Buka', isi: 'baca di dalam Teamspace, atau di Google bila ingin mengedit.' }, { judul: 'Folder', isi: 'mengelompokkan dokumen.' }] };

const LANGKAH: Record<Peran, Langkah[]> = {
  mgr: [
    SAMBUTAN, DASHBOARD,
    { ikon: 'tasks', judul: 'Tugas Saya', target: T.saya, isi: 'Tugas yang ditunjuk kepadamu sebagai PIC.', poin: [
      { judul: 'Angka merah', isi: 'jumlah tugasmu yang masih aktif.' }, { judul: 'Tab', isi: 'Hari ini, Minggu ini, Nanti, Selesai.' }, { judul: 'Tombol di tiap baris', isi: 'Mulai, Submit, atau Lihat revisi sesuai status.' }] },
    { ikon: 'list', judul: 'Semua Tugas', target: T.semua, isi: 'Papan seluruh tugas tim, khusus Leader dan Management.', poin: [
      { judul: 'Kolom', isi: 'To do, Dikerjakan, Direview, Revisi, Selesai.' }, { judul: 'Chip', isi: 'Terlambat, Butuh review, Prioritas tinggi.' }, { judul: 'Filter', isi: 'cari judul, status, project, atau PIC.' }, { judul: 'Angka merah', isi: 'tugas yang menunggu review kamu.' }] },
    KALENDER, DOKUMEN,
    { ikon: 'folder', judul: 'Project', target: T.project, isi: 'Kelompok tugas per project, lengkap dengan jumlah tugas aktifnya.', poin: [
      { judul: 'Klik nama project', isi: 'untuk melihat tugasnya.' }, { judul: 'Tombol +', isi: 'menambah project baru (Leader dan Management).' }] },
    { ikon: 'users', judul: 'Menu Workspace', target: T.workspace, isi: 'Pengelolaan tim dan akunmu.', poin: [
      { judul: 'Team', isi: 'daftar anggota, peran, dan undangan.' }, { judul: 'Aktivitas', isi: 'riwayat semua kejadian di tim.' }, { judul: 'Pengaturan', isi: 'tema terang/gelap, tutorial ini, serta Google Drive dan nama workspace untuk Leader.' }] },
    { ikon: 'search', judul: 'Bar atas', target: T.atas, isi: 'Empat alat yang selalu ada di setiap halaman.', poin: [
      { judul: 'Cari', isi: 'tugas, dokumen, atau anggota. Tekan Ctrl+K untuk langsung mengetik.' }, { judul: '+ Buat tugas', isi: 'isi judul, project, PIC, dan deadline.' }, { judul: 'Lonceng', isi: 'notifikasi; titik merah = ada yang belum dibaca.' }, { judul: 'Avatar', isi: 'membuka Pengaturan.' }] },
    { ikon: 'refresh', judul: 'Alur satu tugas', isi: 'Dari dibuat sampai selesai:', poin: [
      { judul: '1. Kamu', isi: 'buat tugas dan pilih PIC.' }, { judul: '2. PIC', isi: 'klik Mulai (Dikerjakan), lalu kirim hasil (file, tautan, catatan) sehingga status menjadi Direview.' },
      { judul: '3. Kamu', isi: 'buka tugasnya lalu Setujui (Selesai) atau Minta revisi dengan komentar.' }, { judul: '4. PIC', isi: 'membaca revisi dan Kirim ulang.' }] },
  ],
  member: [
    SAMBUTAN, DASHBOARD,
    { ikon: 'tasks', judul: 'Tugas Saya', target: T.saya, isi: 'Semua tugas yang diberikan kepadamu. Mulai dari sini setiap hari.', poin: [
      { judul: 'Angka merah', isi: 'jumlah tugasmu yang masih aktif.' }, { judul: 'Tab', isi: 'Hari ini, Minggu ini, Nanti, Selesai.' }, { judul: 'Tombol di tiap baris', isi: 'Mulai, Submit, atau Lihat revisi sesuai status.' }] },
    KALENDER, DOKUMEN,
    { ikon: 'folder', judul: 'Project', target: T.project, isi: 'Kelompok tugas per project, lengkap dengan jumlah tugas aktifnya. Klik untuk melihat isinya.' },
    { ikon: 'users', judul: 'Menu Workspace', target: T.workspace, isi: 'Aktivitas dan akunmu.', poin: [
      { judul: 'Aktivitas', isi: 'riwayat kejadian di tim.' }, { judul: 'Pengaturan', isi: 'tema terang/gelap dan tutorial ini.' }] },
    { ikon: 'search', judul: 'Bar atas', target: T.atas, isi: 'Alat yang selalu ada di setiap halaman.', poin: [
      { judul: 'Cari', isi: 'tugas, dokumen, atau anggota. Tekan Ctrl+K untuk langsung mengetik.' }, { judul: 'Lonceng', isi: 'notifikasi tugas baru atau revisi; titik merah = belum dibaca.' }, { judul: 'Avatar', isi: 'membuka Pengaturan.' }] },
    { ikon: 'refresh', judul: 'Alur mengerjakan tugas', isi: 'Dari diterima sampai selesai:', poin: [
      { judul: '1. Mulai', isi: 'klik Mulai di Tugas Saya (status Dikerjakan).' }, { judul: '2. Kirim', isi: 'buka tugasnya, unggah file atau tautan, tambahkan catatan, lalu Kirim untuk review.' },
      { judul: '3. Revisi?', isi: 'tombolnya menjadi Lihat revisi: baca komentar, perbaiki, lalu Kirim ulang.' }, { judul: '4. Selesai', isi: 'setelah disetujui, tugas pindah ke tab Selesai.' }] },
  ],
};

type Kotak = { top: number; left: number; width: number; height: number };
/** Elemen pertama dari daftar selector yang benar-benar terlihat di layar (ukuran > 0). */
function cari(selektor?: string[]): HTMLElement | null {
  for (const s of selektor ?? []) {
    const el = document.querySelector<HTMLElement>(s);
    if (el) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) return el; }
  }
  return null;
}
const jepit = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export default function Tutorial({ peran, otomatis, kunci, selesai }: { peran: Peran; otomatis: boolean; kunci: string; selesai: () => Promise<unknown> }) {
  const langkah = LANGKAH[peran];
  const [buka, setBuka] = useState(false);
  const [i, setI] = useState(0);
  const [sorot, setSorot] = useState<Kotak | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [, mulaiSimpan] = useTransition();
  const tersimpan = useRef(!otomatis);
  const kotak = useRef<HTMLDivElement>(null);
  const tombolUtama = useRef<HTMLButtonElement>(null);
  const kLocal = `tutorial-selesai-${kunci}`;

  // Buka otomatis sekali. localStorage = cadangan bila penyimpanan di server gagal.
  useEffect(() => {
    let sudah = false; try { sudah = localStorage.getItem(kLocal) === '1'; } catch { /* abaikan */ }
    if (otomatis && !sudah) setBuka(true);
  }, [otomatis, kLocal]);
  // Dibuka manual dari Pengaturan.
  useEffect(() => {
    const h = () => { setI(0); setBuka(true); };
    window.addEventListener('buka-tutorial', h); return () => window.removeEventListener('buka-tutorial', h);
  }, []);

  function tutup() {
    setBuka(false);
    try { localStorage.setItem(kLocal, '1'); } catch { /* abaikan */ }
    if (!tersimpan.current) { tersimpan.current = true; mulaiSimpan(() => { selesai().catch(() => {}); }); }
  }
  const terakhir = i === langkah.length - 1;
  const maju = () => (terakhir ? tutup() : setI((n) => n + 1));

  // Hitung ulang posisi sorotan saat langkah berganti, layar diubah ukurannya, atau digulir.
  useLayoutEffect(() => {
    if (!buka) return;
    const hitung = () => {
      const el = cari(langkah[i].target);
      if (!el) { setSorot(null); return; }
      const r = el.getBoundingClientRect(); const p = 6;
      setSorot({ top: r.top - p, left: r.left - p, width: r.width + p * 2, height: r.height + p * 2 });
    };
    cari(langkah[i].target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    hitung();
    window.addEventListener('resize', hitung); window.addEventListener('scroll', hitung, true);
    return () => { window.removeEventListener('resize', hitung); window.removeEventListener('scroll', hitung, true); };
  }, [buka, i, langkah]);

  // Tempatkan kartu di dekat sorotan (kanan → bawah → atas); di HP di atas/bawah layar; tanpa sorotan = tengah.
  useLayoutEffect(() => {
    if (!buka || !kotak.current) return;
    const w = kotak.current.offsetWidth, h = kotak.current.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, m = 16;
    let p: { top: number; left: number };
    if (!sorot) p = { top: (vh - h) / 2, left: (vw - w) / 2 };
    else if (vw < 640) p = { left: (vw - w) / 2, top: sorot.top + sorot.height / 2 > vh / 2 ? m : vh - h - m };
    else if (sorot.left + sorot.width + m + w <= vw - m) p = { left: sorot.left + sorot.width + m, top: jepit(sorot.top, m, vh - h - m) };
    else if (sorot.top + sorot.height + m + h <= vh - m) p = { left: jepit(sorot.left, m, vw - w - m), top: sorot.top + sorot.height + m };
    else p = { left: jepit(sorot.left, m, vw - w - m), top: jepit(sorot.top - h - m, m, vh - h - m) };
    setPos((lama) => (lama && Math.abs(lama.top - p.top) < 1 && Math.abs(lama.left - p.left) < 1 ? lama : p));
  }, [buka, i, sorot]);

  // Saat terbuka: fokus ke tombol utama, kunci scroll halaman, keyboard (Esc = lewati, panah = pindah, Tab tetap di kartu).
  useEffect(() => {
    if (!buka) return;
    const lama = document.body.style.overflow; document.body.style.overflow = 'hidden';
    tombolUtama.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); tutup(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); maju(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setI((n) => Math.max(0, n - 1)); }
      else if (e.key === 'Tab' && kotak.current) {
        const f = Array.from(kotak.current.querySelectorAll<HTMLElement>('button:not([disabled])'));
        if (!f.length) return;
        const awal = f[0], akhir = f[f.length - 1];
        if (e.shiftKey && document.activeElement === awal) { e.preventDefault(); akhir.focus(); }
        else if (!e.shiftKey && document.activeElement === akhir) { e.preventDefault(); awal.focus(); }
      }
    };
    window.addEventListener('keydown', h);
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = lama; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buka, i]);

  if (!buka) return null;
  const l = langkah[i];
  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      {/* Lapisan gelap. Dengan sorotan: lubang di sekeliling elemen target; tanpa sorotan: gelap penuh. */}
      {sorot ? (
        <div aria-hidden className="pointer-events-none fixed rounded-2xl outline outline-2 outline-primary transition-all duration-200"
          style={{ top: sorot.top, left: sorot.left, width: sorot.width, height: sorot.height, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.55)' }} />
      ) : <div aria-hidden className="fixed inset-0 bg-black/55" />}

      <div ref={kotak} role="dialog" aria-modal="true" aria-labelledby="tutorial-judul" aria-describedby="tutorial-isi"
        style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, opacity: pos ? 1 : 0 }}
        className="fixed w-[min(380px,calc(100vw-32px))] rounded-3xl bg-surface p-5 shadow-[0_24px_60px_rgb(0_0_0/0.3)] transition-[top,left,opacity] duration-200 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs font-medium text-faint" aria-live="polite">Langkah {i + 1} dari {langkah.length}</p>
          <button type="button" onClick={tutup} className="rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-sunken hover:text-ink">Lewati</button>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-dark"><Icon name={l.ikon} className="h-5 w-5" /></span>
          <h2 id="tutorial-judul" className="text-lg font-bold leading-snug text-ink">{l.judul}</h2>
        </div>
        <p id="tutorial-isi" className="mt-3 text-sm leading-6 text-muted">{l.isi}</p>
        {l.poin && <ul className="mt-3 space-y-1.5 rounded-2xl bg-sunken px-4 py-3 text-[13px] leading-5 text-muted">
          {l.poin.map((p) => <li key={p.judul}><span className="font-semibold text-ink">{p.judul}</span> {p.isi}</li>)}</ul>}
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1" aria-hidden>
            {langkah.map((_, n) => <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? 'w-4 bg-primary-deep' : 'w-1.5 bg-line-strong'}`} />)}
          </div>
          <div className="flex gap-2">
            {i > 0 && <button type="button" onClick={() => setI((n) => n - 1)} className="btn btn-sm">Kembali</button>}
            <button ref={tombolUtama} type="button" onClick={maju} className="btn btn-primary btn-sm">{terakhir ? 'Selesai' : 'Lanjut'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}