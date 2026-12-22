'use client';
// Bagian interaktif halaman Fokus. Semua angka dihitung dari cap waktu (bukan jumlah tik) supaya tetap akurat setelah tab tertidur.
import { useEffect, useRef, useState, useTransition } from 'react';
import Icon from '@/components/Icon';
import { jam } from '@/lib/waktu';
import { simpanCatatan, ubahCek } from '@/app/(workspace)/time/actions';

const JAM = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta', hourCycle: 'h23' });
const dua = (n: number) => String(n).padStart(2, '0');
/** Penyimpanan ringan preferensi tampilan; aman bila storage diblokir. */
const baca = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const tulis = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
const BISU = 'ts-fokus-bisu'; const SUARA = 'ts-fokus-suara';

/** Bunyi pendek tanda blok selesai (tanpa berkas audio). */
function bunyi() {
  try {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext; const c = new AC(); const o = c.createOscillator(); const g = c.createGain();
    o.type = 'sine'; o.frequency.value = 660; g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.2);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 1.3); setTimeout(() => c.close(), 1600);
  } catch { /* browser tanpa WebAudio */ }
}

/** Jam hitung-mundur besar + keterangan sesi + garis kemajuan. `since` = awal sesi berjalan (ISO) atau null; `diam` = detik yang ditampilkan saat tidak berjalan. */
export function JamHitungMundur({ since, rencana, diam, label, keterangan }: { since: string | null; rencana: number; diam: number; label: string; keterangan: string }) {
  const hitung = () => (since ? rencana - Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 1000)) : diam);
  const [sisa, setSisa] = useState(hitung); const [now, setNow] = useState<number | null>(null); const sudah = useRef(false);
  useEffect(() => {
    setNow(Date.now()); setSisa(hitung()); sudah.current = false;
    if (!since) return;
    const id = setInterval(() => { setSisa(hitung()); setNow(Date.now()); }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [since, rencana, diam]);
  const habis = !!since && sisa <= 0;
  useEffect(() => {
    if (!habis || sudah.current) return; sudah.current = true;
    if (baca(BISU) === '1') return;
    bunyi(); const t = document.title; document.title = `Waktu habis · ${label}`; setTimeout(() => { document.title = t; }, 8000);
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Waktu habis', { body: label }); } catch { /* abaikan */ }
  }, [habis, label]);
  const tampil = Math.max(0, sisa); const persen = rencana > 0 ? Math.min(100, Math.max(0, ((since ? rencana - sisa : rencana - diam) / rencana) * 100)) : 0;
  const selesaiSekitar = since && !habis && now ? JAM.format(new Date(now + sisa * 1000)).replace(':', '.') : null;
  return (
    <>
      <p role="timer" suppressHydrationWarning className="num mt-6 text-center font-serif text-[88px] font-normal leading-none tracking-[-0.03em] text-white sm:text-[128px] lg:text-[148px]">{dua(Math.floor(tampil / 60))}:{dua(tampil % 60)}</p>
      <p className="mt-10 text-center text-sm text-white/70" aria-live="polite">{habis ? 'Waktu habis — istirahat dulu, atau lanjutkan bila masih mengalir.' : `${keterangan}${selesaiSekitar ? ` · selesai sekitar ${selesaiSekitar}` : ''}`}</p>
      <div className="mx-auto mt-5 h-1 w-full max-w-[640px] overflow-hidden rounded-full bg-white/20" aria-hidden><div suppressHydrationWarning className="h-full rounded-full bg-white transition-[width] duration-1000 ease-linear" style={{ width: `${persen}%` }} /></div>
    </>);
}

/** Tiga chip bawah kartu: suara latar (hujan ringan, dibuat dengan WebAudio), layar penuh, bisukan notifikasi. */
export function ChipFokus({ targetId }: { targetId: string }) {
  const [suara, setSuara] = useState(false); const [bisu, setBisu] = useState(false); const [penuh, setPenuh] = useState(false);
  const ctx = useRef<{ c: AudioContext; g: GainNode } | null>(null);
  useEffect(() => { setBisu(baca(BISU) === '1'); const f = () => setPenuh(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); ctx.current?.c.close().catch(() => {}); }; }, []);
  const nyalakan = () => {
    try {
      const AC = window.AudioContext ?? (window as any).webkitAudioContext; const c: AudioContext = new AC();
      const len = c.sampleRate * 2; const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 6; }   // derau cokelat → mirip hujan jauh
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.4; const g = c.createGain(); g.gain.value = 0.35;
      src.connect(f).connect(g).connect(c.destination); src.start(); ctx.current = { c, g }; setSuara(true); tulis(SUARA, '1');
    } catch { setSuara(false); }
  };
  const matikan = () => { ctx.current?.c.close().catch(() => {}); ctx.current = null; setSuara(false); tulis(SUARA, '0'); };
  const cls = 'inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-medium text-white transition-colors hover:bg-white/25 focus-visible:outline-white';
  return (
    <div className="mt-auto flex flex-wrap items-center justify-center gap-2.5 pt-10">
      <button type="button" aria-pressed={suara} className={cls} onClick={suara ? matikan : nyalakan}><Icon name="activity" className="h-4 w-4" />Suara latar: {suara ? 'hujan ringan' : 'mati'}</button>
      <button type="button" aria-pressed={penuh} className={cls} onClick={() => { const el = document.getElementById(targetId); if (document.fullscreenElement) void document.exitFullscreen(); else void el?.requestFullscreen?.().catch(() => {}); }}>{penuh ? 'Keluar layar penuh' : 'Mode layar penuh'}</button>
      <button type="button" aria-pressed={bisu} className={cls} onClick={() => { const v = !bisu; setBisu(v); tulis(BISU, v ? '1' : '0'); if (!v) try { if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission(); } catch { /* abaikan */ } }}>{bisu ? 'Notifikasi dibisukan' : 'Bisukan notifikasi'}</button>
    </div>);
}

/** Kartu "Target hari ini": angka hidup (sesi fokus yang berjalan ikut dihitung). */
export function TargetHarian({ dasar, since, target }: { dasar: number; since: string | null; target: number }) {
  const hitung = () => dasar + (since ? Math.max(0, Math.floor((Date.now() - Date.parse(since)) / 1000)) : 0);
  const [d, setD] = useState(hitung);
  useEffect(() => { setD(hitung()); if (!since) return; const id = setInterval(() => setD(hitung()), 15_000); return () => clearInterval(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [dasar, since]);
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
  const [teks, setTeks] = useState(awal); const [status, setStatus] = useState<'' | 'menyimpan' | 'tersimpan' | 'gagal'>(''); const t = useRef<ReturnType<typeof setTimeout>>();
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
