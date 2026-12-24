'use client';
// Bagian interaktif halaman Fokus. Semua angka dihitung dari cap waktu (bukan jumlah tik) supaya tetap akurat setelah tab tertidur.
import { useEffect, useRef, useState, useTransition } from 'react';
import Icon from '@/components/Icon';
import { jam } from '@/lib/waktu';
import { useBeku } from './beku';
import { simpanCatatan, ubahCek } from '@/app/(workspace)/time/actions';

const JAM = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta', hourCycle: 'h23' });
const dua = (n: number) => String(n).padStart(2, '0');
/** Penyimpanan ringan preferensi tampilan; aman bila storage diblokir. */
const tulis = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
const SUARA = 'ts-fokus-suara';

/** Stopwatch: dihitung dari cap waktu, jadi tetap akurat setelah tab tertidur. */
export function JamStopwatch({ since, sebelumnya }: { since: string | null; sebelumnya: number }) {
  const beku = useBeku(since);
  const hitung = () => sebelumnya + (since ? Math.max(0, Math.floor(((beku ?? Date.now()) - Date.parse(since)) / 1000)) : 0);
  const [d, setD] = useState(hitung);
  useEffect(() => { setD(hitung()); if (!since || beku) return; const id = setInterval(() => setD(hitung()), 1000); return () => clearInterval(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [since, sebelumnya, beku]);
  return (
    <>
      <p role="timer" suppressHydrationWarning className="num mt-10 text-center font-serif text-[64px] leading-none text-white sm:text-[112px]">{dua(Math.floor(d / 3600))}:{dua(Math.floor(d / 60) % 60)}:{dua(d % 60)}</p>
      <p className="mt-6 text-center text-sm text-white/70">{since ? 'Sedang berjalan' : sebelumnya ? 'Dijeda, total hari ini untuk tugas ini' : 'Siap dimulai'}</p>
    </>);
}

/** Tiga chip bawah kartu: suara latar alam, layar penuh, bisukan notifikasi. */
export function ChipFokus({ targetId }: { targetId: string }) {
  const [suara, setSuara] = useState(false); const [penuh, setPenuh] = useState(false);
  const henti = useRef<() => void>(() => {});
  useEffect(() => { const f = () => setPenuh(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); henti.current(); }; }, []);
  // Suara alam: rekaman public/audio/alam.mp3 bila ada; kalau tidak, angin lembut + kicau burung sesekali (WebAudio).
  const sintetis = () => {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext; const c: AudioContext = new AC();
    const buf = c.createBuffer(1, c.sampleRate * 8, c.sampleRate); const d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 2.5; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.12;
    const lfo = c.createOscillator(); const dalam = c.createGain(); lfo.frequency.value = 0.08; dalam.gain.value = 0.05; lfo.connect(dalam).connect(g.gain);
    src.connect(f).connect(g).connect(c.destination); src.start(); lfo.start();
    const kicau = () => {
      const dasar = 2200 + Math.random() * 900;
      for (let n = 0; n < 2 + Math.floor(Math.random() * 3); n++) {
        const t = c.currentTime + n * 0.18; const o = c.createOscillator(); const v = c.createGain();
        o.frequency.setValueAtTime(dasar, t); o.frequency.exponentialRampToValueAtTime(dasar * 1.25, t + 0.09);
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.025, t + 0.03); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        o.connect(v).connect(c.destination); o.start(t); o.stop(t + 0.15);
      }
    };
    const id = setInterval(() => { if (Math.random() < 0.6) kicau(); }, 4000);
    return () => { clearInterval(id); c.close().catch(() => {}); };
  };
  const nyalakan = async () => {
    henti.current(); setSuara(true); tulis(SUARA, '1');
    const rekaman = new Audio('/audio/alam.mp3'); rekaman.loop = true; rekaman.volume = 0.4;
    henti.current = () => rekaman.pause();
    try { await rekaman.play(); }
    catch { try { henti.current = sintetis(); } catch { setSuara(false); } }
  };
  const matikan = () => { henti.current(); henti.current = () => {}; setSuara(false); tulis(SUARA, '0'); };
  const cls = 'inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium text-white transition-colors hover:bg-white/25 focus-visible:outline-white';
  return (
    <div className="mt-auto flex flex-wrap items-center justify-center gap-2.5 pt-10">
      <button type="button" aria-pressed={suara} className={cls} onClick={suara ? matikan : nyalakan}><Icon name="activity" className="h-4 w-4" />Suara latar: {suara ? 'alam' : 'mati'}</button>
      <button type="button" aria-pressed={penuh} className={cls} onClick={() => { const el = document.getElementById(targetId); if (document.fullscreenElement) void document.exitFullscreen(); else void el?.requestFullscreen?.().catch(() => {}); }}>{penuh ? 'Keluar layar penuh' : 'Mode layar penuh'}</button>
    </div>);
}

/** Kartu "Target hari ini": angka hidup (sesi fokus yang berjalan ikut dihitung). */
export function TargetHarian({ dasar, since, target }: { dasar: number; since: string | null; target: number }) {
  const beku = useBeku(since);
  const hitung = () => dasar + (since ? Math.max(0, Math.floor(((beku ?? Date.now()) - Date.parse(since)) / 1000)) : 0);
  const [d, setD] = useState(hitung);
  useEffect(() => { setD(hitung()); if (!since || beku) return; const id = setInterval(() => setD(hitung()), 15_000); return () => clearInterval(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [dasar, since, beku]);
  const menit = Math.floor(d / 60); const persen = Math.min(100, Math.round((d / target) * 100));
  return (
    <div>
      <p className="mt-3 flex items-baseline gap-2.5"><span className="num font-serif text-[56px] font-normal leading-none tracking-[-0.02em] text-ink" suppressHydrationWarning>{menit < 60 ? menit : jam(d)}</span><span className="text-base text-muted">{menit < 60 ? 'menit' : ''} dari {Math.round(target / 3600)} jam</span></p>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen} aria-label="Kemajuan target fokus hari ini"><div className="h-full rounded-full bg-primary-deep" style={{ width: `${persen}%` }} /></div>
    </div>);
}

/** Daftar periksa tugas yang sedang difokuskan. Centang langsung disimpan. */
export function DaftarPeriksa({ item }: { item: { id: string; judul: string; selesai: boolean }[] }) {
  const [state, setState] = useState(item); const [, mulai] = useTransition(); const [err, setErr] = useState('');
  useEffect(() => setState(item), [item]);
  const ganti = (id: string, v: boolean) => { setState((s) => s.map((x) => (x.id === id ? { ...x, selesai: v } : x))); setErr(''); mulai(async () => { const r = await ubahCek(id, v); if (r.error) { setErr(r.error); setState((s) => s.map((x) => (x.id === id ? { ...x, selesai: !v } : x))); } }); };
  return (
    <>
      <ul className="mt-5 space-y-3.5">
        {state.map((x) => (
          <li key={x.id}>
            <label className="flex cursor-pointer items-center gap-3.5 text-base">
              <input type="checkbox" checked={x.selesai} onChange={(e) => ganti(x.id, e.target.checked)} className="peer sr-only" />
              <span aria-hidden className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md border-[1.5px] border-control bg-surface text-on-primary transition-colors peer-checked:border-primary-deep peer-checked:bg-primary-deep peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">{x.selesai && <Icon name="check" className="h-4 w-4" />}</span>
              <span className={x.selesai ? 'text-muted line-through' : 'text-ink'}>{x.judul}</span>
            </label>
          </li>))}
      </ul>
      {err && <p role="alert" className="mt-3 text-xs text-bad">{err}</p>}
    </>);
}

/** Catatan untuk sesi yang sedang berjalan; tersimpan otomatis saat berhenti mengetik. */
export function CatatanSesi({ sesiId, awal }: { sesiId: string | null; awal: string }) {
  const [teks, setTeks] = useState(awal); const [status, setStatus] = useState<'' | 'menyimpan' | 'tersimpan' | 'gagal'>(''); const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const terakhir = useRef(awal);
  useEffect(() => { setTeks(awal); terakhir.current = awal; }, [sesiId, awal]);
  useEffect(() => () => clearTimeout(t.current), []);
  const simpan = async (v: string) => {
    if (!sesiId || v === terakhir.current) return; setStatus('menyimpan');
    const r = await simpanCatatan(sesiId, v); if (r.ok) { terakhir.current = v; setStatus('tersimpan'); } else setStatus('gagal');
  };
  return (
    <div>
      <textarea value={teks} disabled={!sesiId} maxLength={2000} rows={4} aria-label="Catatan sesi" placeholder={sesiId ? 'Tulis apa yang dikerjakan atau hambatan yang muncul.' : 'Mulai sesi fokus untuk menulis catatan.'}
        onChange={(e) => { setTeks(e.target.value); setStatus(''); clearTimeout(t.current); const v = e.target.value; t.current = setTimeout(() => void simpan(v), 900); }} onBlur={() => { clearTimeout(t.current); void simpan(teks); }}
        className="mt-4 block min-h-[112px] w-full resize-y rounded-2xl border border-control bg-surface px-4 py-3.5 text-base text-ink placeholder:text-faint hover:border-faint focus-visible:border-primary disabled:cursor-not-allowed disabled:bg-sunken" />
      <p className="mt-1.5 h-4 text-xs text-faint" aria-live="polite">{status === 'menyimpan' ? 'Menyimpan…' : status === 'tersimpan' ? 'Tersimpan' : status === 'gagal' ? 'Gagal menyimpan. Coba lagi.' : ''}</p>
    </div>);
}
