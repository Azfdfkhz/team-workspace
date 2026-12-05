import TimerKontrol from './TimerKontrol';
import LiveClock from './LiveClock';
import { detik, fokusPerTugas, jam, jamMenit, tanggalPendek, type Sesi } from '@/lib/waktu';
import { todayKey, wibKey } from '@/lib/datetime';

/** Kartu "Waktu tercatat" di detail tugas (hanya untuk PIC): jam, tombol kendali, dan beberapa sesi terakhir. */
export default function WaktuTugasCard({ taskId, sesiTugas, aktif, bolehCatat, back }: {
  taskId: string; sesiTugas: Sesi[]; aktif: { task_id: string; kind: 'focus' | 'break' } | null; bolehCatat: boolean; back: string;
}) {
  const berjalan = sesiTugas.find((s) => !s.ended_at) ?? null;
  const fokusSelesai = (fokusPerTugas(sesiTugas.filter((s) => s.ended_at)).get(taskId)) ?? 0;
  const diTugasIni = !!aktif && aktif.task_id === taskId;
  const lainBerjalan = !!aktif && !diTugasIni;
  const hariIni = todayKey();
  const terakhir = sesiTugas.slice(0, 6);
  return (
    <section className="card" aria-labelledby="h-waktu">
      <h2 id="h-waktu" className="text-base font-semibold text-ink">Waktu tercatat</h2>
      <LiveClock base={fokusSelesai} since={berjalan?.kind === 'focus' ? berjalan.started_at : null} className="mt-5 block text-5xl text-ink" />
      <p className="mt-3 text-xs text-muted">
        {berjalan?.kind === 'focus' ? 'Aktif · tidak ada batas waktu' : berjalan ? 'Sedang istirahat' : fokusSelesai ? 'Total fokus di tugas ini' : 'Belum ada waktu tercatat'}</p>
      {bolehCatat && (
        <div className="mt-4">
          <TimerKontrol aktif={aktif} taskId={taskId} back={back} ukuran="kecil" labelMulai={lainBerjalan ? 'Pindah fokus ke sini' : fokusSelesai ? 'Lanjutkan' : 'Mulai fokus'} />
          {lainBerjalan && <p className="mt-2 text-[11px] leading-4 text-faint">Timer sedang berjalan di tugas lain; memulai di sini akan menghentikannya.</p>}
        </div>)}
      {!bolehCatat && <p className="mt-4 text-xs leading-5 text-muted">Timer tidak tersedia pada tugas yang sedang direview, selesai, dibatalkan, atau diarsipkan.</p>}
      {terakhir.length > 0 && (
        <ul className="mt-5 space-y-2.5 border-t border-line pt-4">
          {terakhir.map((s) => {
            const hari = wibKey(s.started_at);
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted">{hari !== hariIni && <>{tanggalPendek(hari)} · </>}{jamMenit(s.started_at)} – {s.ended_at ? jamMenit(s.ended_at) : 'sekarang'}</span>
                <span className="flex items-center gap-3">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${s.kind === 'focus' ? 'bg-primary-soft text-primary-dark' : 'bg-warn-soft text-warn'}`}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />{s.kind === 'focus' ? 'Fokus' : 'Istirahat'}</span>
                  <span className="w-14 text-right font-semibold tabular-nums text-ink">{s.ended_at ? jam(detik(s)) : '…'}</span>
                </span>
              </li>); })}
        </ul>)}
    </section>);
}

/** Catatan "Referensi" — rata-rata tugas sejenis di workspace. Hanya muncul bila datanya cukup; selalu ditegaskan bukan target. */
export function ReferensiWaktu({ tahap, n, rata }: { tahap: string; n: number; rata: number }) {
  return (
    <section className="rounded-2xl bg-sunken p-5" aria-label="Referensi waktu">
      <p className="text-[11px] font-semibold uppercase tracking-[.08em] text-muted">Referensi</p>
      <p className="mt-2 text-sm leading-6 text-ink">Pekerjaan tahap {tahap.toLowerCase()} rata-rata {jam(rata)} dari {n} tugas pembanding.</p>
      <p className="mt-1 text-xs text-muted">Hanya referensi, bukan target atau tenggat.</p>
    </section>);
}
