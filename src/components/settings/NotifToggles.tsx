'use client';
import { useState, useTransition } from 'react';
import { GRUP_NOTIF, type KunciNotif } from '@/lib/notif-prefs';

type Props = { nilaiAwal: Record<KunciNotif, boolean>; tampilkanReview: boolean; simpan: (k: string, v: boolean) => Promise<{ ok: boolean }> };

/** Saklar notifikasi. Berubah langsung di layar, disimpan otomatis; bila gagal, saklar kembali dan muncul pesan. */
export default function NotifToggles({ nilaiAwal, tampilkanReview, simpan }: Props) {
  const [nilai, setNilai] = useState(nilaiAwal);
  const [pesan, setPesan] = useState<{ jenis: 'ok' | 'gagal'; teks: string } | null>(null);
  const [, mulai] = useTransition();

  function ubah(k: KunciNotif) {
    const baru = !nilai[k];
    setNilai((n) => ({ ...n, [k]: baru })); setPesan(null);
    mulai(async () => {
      let ok = false;
      try { ok = (await simpan(k, baru)).ok; } catch { ok = false; }
      if (ok) setPesan({ jenis: 'ok', teks: 'Perubahan tersimpan otomatis.' });
      else { setNilai((n) => ({ ...n, [k]: !baru })); setPesan({ jenis: 'gagal', teks: 'Perubahan belum tersimpan. Periksa koneksi lalu coba lagi.' }); }
    });
  }

  return (
    <div className="space-y-4">
      {GRUP_NOTIF.filter((g) => !g.hanyaMgr || tampilkanReview).map((g) => (
        <section key={g.judul} className="card" aria-labelledby={`notif-${g.judul}`}>
          <h2 id={`notif-${g.judul}`} className="mb-1 text-lg">{g.judul}</h2>
          <ul>
            {g.item.map((i) => (
              <li key={i.kunci} className="flex items-center justify-between gap-4 border-b border-line py-3.5 last:border-b-0">
                <div className="min-w-0">
                  <p id={`l-${i.kunci}`} className="text-sm font-medium text-ink">{i.judul}{i.segera && <span className="badge ml-2 bg-neutral-soft text-muted">Segera hadir</span>}</p>
                  <p className="mt-0.5 text-xs text-muted">{i.ket}</p>
                </div>
                <button type="button" role="switch" aria-checked={nilai[i.kunci]} aria-labelledby={`l-${i.kunci}`} onClick={() => ubah(i.kunci)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${nilai[i.kunci] ? 'bg-primary-deep' : 'bg-line-strong'}`}>
                  <span aria-hidden className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${nilai[i.kunci] ? 'translate-x-5' : ''}`} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p role="status" aria-live="polite" className={`min-h-5 text-center text-xs ${pesan?.jenis === 'gagal' ? 'text-bad' : 'text-muted'}`}>{pesan?.teks ?? 'Perubahan tersimpan otomatis.'}</p>
    </div>
  );
}
