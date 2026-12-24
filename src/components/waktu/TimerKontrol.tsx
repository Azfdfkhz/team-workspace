'use client';
import { useEffect, useState, useTransition } from 'react';
import ConfirmAction from '@/components/ConfirmAction';
import Icon from '@/components/Icon';
import { bekukan } from './beku';
import { hapusSesi, jedaTimer, mulaiFokus, mulaiIstirahat, selesaiTimer } from '@/app/(workspace)/time/actions';

const DASAR = 'inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-colors disabled:cursor-wait';
const UKURAN = { besar: 'h-11 px-5', kecil: 'h-8 px-3.5 !text-xs !rounded-xl' };
const GAYA_TERANG = {
  jeda: 'border border-line bg-surface text-ink hover:bg-sunken',
  istirahat: 'bg-primary-soft text-primary-dark hover:bg-primary-soft/70',
  utama: 'bg-primary-deep text-on-primary hover:bg-forest',
};

const GAYA_GELAP = {
  jeda: 'border border-white/30 bg-transparent text-white hover:bg-white/10',
  istirahat: 'bg-white/15 text-white hover:bg-white/25',
  utama: 'bg-white text-[#32422C] hover:bg-[#E2E9DA]',
};

type Props = {
  /** Timer yang sedang berjalan milik pengguna (di tugas mana pun), atau null. */
  aktif: { task_id: string; kind: 'focus' | 'break' } | null;
  /** Tugas yang dikendalikan tombol ini. Kosong = kendalikan timer yang sedang berjalan saja. */
  taskId?: string;
  back: string;
  ukuran?: keyof typeof UKURAN;
  labelMulai?: string;
  /** Untuk latar gelap (kartu Fokus berikutnya di Dashboard). */
  gelap?: boolean;
};

/** Tombol timer sesuai keadaan: Jeda · Istirahat · Selesai (fokus berjalan) / Lanjut fokus · Selesai (istirahat) / Mulai fokus. */
export default function TimerKontrol({ aktif: dariServer, taskId, back, ukuran = 'besar', labelMulai, gelap = false }: Props) {
  const [aktif, setAktif] = useState(dariServer);
  const [sibuk, jalankan] = useTransition();
  useEffect(() => { setAktif(dariServer); }, [dariServer?.task_id, dariServer?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const GAYA = gelap ? GAYA_GELAP : GAYA_TERANG;
  const u = UKURAN[ukuran]; const ico = ukuran === 'besar' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const diTugasIni = !!aktif && (!taskId || aktif.task_id === taskId);
  // Tombol berganti seketika; penyimpanan berjalan di belakang.
  const tombol = (aksi: (...a: any[]) => Promise<void>, args: any[], cls: string, ikon: string, teks: string, _pending: string) => (
    <button key={teks} type="button" disabled={sibuk} className={`${DASAR} ${u} ${cls}`} onClick={() => {
      const id = taskId ?? aktif?.task_id;
      bekukan(aksi === mulaiFokus ? null : Date.now());
      setAktif(aksi === mulaiFokus ? { task_id: args[0], kind: 'focus' } : aksi === mulaiIstirahat && id ? { task_id: id, kind: 'break' } : null);
      jalankan(async () => { try { await aksi(...args); } catch (e) { bekukan(null); setAktif(dariServer); throw e; } });
    }}><Icon name={ikon} className={ico} />{teks}</button>
  );
  if (diTugasIni && aktif!.kind === 'focus') return (
    <div className="flex flex-wrap gap-2.5">
      {tombol(jedaTimer, [back], GAYA.jeda, 'pause', 'Jeda', 'Menjeda…')}
      {tombol(mulaiIstirahat, [back], GAYA.istirahat, 'coffee', 'Istirahat', 'Memulai…')}
      {tombol(selesaiTimer, [back], GAYA.utama, 'check', 'Selesai', 'Menyimpan…')}
    </div>);
  if (diTugasIni) return (   // sedang istirahat
    <div className="flex flex-wrap gap-2.5">
      {tombol(mulaiFokus, [aktif!.task_id, back], GAYA.utama, 'play', 'Lanjut fokus', 'Memulai…')}
      {tombol(selesaiTimer, [back], GAYA.jeda, 'check', 'Selesai', 'Menyimpan…')}
    </div>);
  if (!taskId) return null;
  return <div className="flex flex-wrap gap-2.5">{tombol(mulaiFokus, [taskId, back], GAYA.utama, 'play', labelMulai ?? 'Mulai fokus', 'Memulai…')}</div>;
}

/** Tombol hapus kecil untuk satu sesi yang sudah selesai (Riwayat Waktu). */
export function HapusSesi({ id, back }: { id: string; back: string }) {
  return (
    <ConfirmAction action={hapusSesi.bind(null, id, back)} title="Hapus sesi ini?"
      message="Sesi dihapus dari Riwayat Waktu dan ikut keluar dari ringkasan serta Insights. Gunakan untuk koreksi, misalnya timer yang lupa dimatikan. Tindakan ini tidak bisa dibatalkan."
      confirmLabel="Ya, hapus sesi" pendingText="Menghapus…" triggerLabel="Hapus sesi ini" triggerClassName="flex h-9 w-9 items-center justify-center rounded-lg text-faint transition-colors hover:bg-bad-soft hover:text-bad"
      trigger={<Icon name="trash" className="h-4 w-4" />} />);
}
