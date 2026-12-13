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
  const status = berjalan?.kind === 'focus' ? 'Aktif · tanpa batas waktu' : berjalan ? 'Sedang istirahat' : fokusSelesai ? 'Total fokus di tugas ini' : 'Belum ada waktu tercatat';
  return (
    <section className="card space-y-4" aria-labelledby="h-waktu">
      <div className="flex items-center justify-between gap-3">
        <h2 id="h-waktu" className="text-base font-semibold text-ink">Waktu tercatat</h2>
        {berjalan?.kind === 'focus' && <span className="badge bg-primary-soft text-primary-dark"><span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />Berjalan</span>}
      </div>
      <div>
        <LiveClock base={fokusSelesai} since={berjalan?.kind === 'focus' ? berjalan.started_at : null} className="block text-4xl leading-none text-ink" />
        <p className="mt-2 text-xs text-muted">{status}</p>
      </div>
      {bolehCatat ? (
        <div>
          <TimerKontrol aktif={aktif} taskId={taskId} back={back} ukuran="kecil" labelMulai={lainBerjalan ? 'Pindah fokus ke sini' : fokusSelesai ? 'Lanjutkan' : 'Mulai fokus'} />
          {lainBerjalan && <p className="mt-2 text-xs leading-5 text-faint">Timer sedang berjalan di tugas lain; memulai di sini akan menghentikannya.</p>}
        </div>
      ) : <p className="rounded-xl bg-sunken px-3 py-2 text-xs leading-5 text-muted">Timer tidak tersedia untuk tugas yang sedang direview, selesai, dibatalkan, atau diarsipkan.</p>}
      {terakhir.length > 0 && (
        <details className="group border-t border-line pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <span>Sesi terakhir ({terakhir.length})</span>
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 transition-transform group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <ul className="mt-3 divide-y divide-line">
            {terakhir.map((s) => {
              const hari = wibKey(s.started_at);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <span className="min-w-0 text-muted">{hari !== hariIni && <>{tanggalPendek(hari)} · </>}{jamMenit(s.started_at)} – {s.ended_at ? jamMenit(s.ended_at) : 'sekarang'}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium ${s.kind === 'focus' ? 'bg-primary-soft text-primary-dark' : 'bg-warn-soft text-warn'}`}>{s.kind === 'focus' ? 'Fokus' : 'Istirahat'}</span>
                    <span className="w-12 text-right font-semibold tabular-nums text-ink">{s.ended_at ? jam(detik(s)) : '…'}</span>
                  </span>
                </li>); })}
          </ul>
        </details>)}
    </section>);
}

/** Catatan "Referensi" — rata-rata tugas sejenis di workspace. Hanya muncul bila datanya cukup; selalu ditegaskan bukan target. */
export function ReferensiWaktu({ tahap, n, rata }: { tahap: string; n: number; rata: number }) {
  return (
    <section className="rounded-2xl bg-sunken px-4 py-3" aria-label="Referensi waktu">
      <p className="text-sm leading-6 text-ink">Pekerjaan tahap {tahap.toLowerCase()} rata-rata {jam(rata)} dari {n} tugas pembanding.</p>
      <p className="mt-1 text-xs text-muted">Hanya referensi, bukan target atau tenggat.</p>
    </section>);
}
