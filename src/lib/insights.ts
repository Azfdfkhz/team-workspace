// Logika murni untuk Insights & Riwayat Waktu (desain Phase 05). Tanpa database, supaya mudah dites. Semua hari/jam memakai WIB.
import { DAYS_ID, MONTHS_ID, todayKey, wibKey } from './datetime';
import { awalBulan, awalPekan, tambahHari } from './kalender';
import { detik, jam, type Hari, type Sesi } from './waktu';

const WIB_MS = 7 * 3600_000;
export const HARI3 = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const HARI_PANJANG = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const bln = (key: string) => MONTHS_ID[Number(key.slice(5, 7)) - 1];
const blnPendek = (key: string) => bln(key).slice(0, 3);
/** 0 = Senin … 6 = Minggu untuk kunci tanggal WIB. */
export const indeksHari = (key: string) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
const jamWib = (iso: string) => new Date(new Date(iso).getTime() + WIB_MS).getUTCHours();

// ───────────────────────── periode ─────────────────────────
export type PeriodeInsights = '7' | '30' | '90';
export const PERIODE_INSIGHTS: { key: PeriodeInsights; label: string; hari: number }[] = [
  { key: '7', label: '7 hari', hari: 7 }, { key: '30', label: '30 hari', hari: 30 }, { key: '90', label: '90 hari', hari: 90 }];
export const periodeInsights = (v?: string): PeriodeInsights => (v === '7' || v === '90' ? v : '30');

export type PeriodeRiwayat = 'hari' | '7' | 'bulan';
export const PERIODE_RIWAYAT: { key: PeriodeRiwayat; label: string }[] = [{ key: 'hari', label: 'Hari' }, { key: '7', label: '7 hari' }, { key: 'bulan', label: 'Bulan' }];
export const periodeRiwayat = (v?: string): PeriodeRiwayat => (v === 'hari' || v === 'bulan' ? v : '7');

export type Rentang2 = { dari: string; sampai: string; prevDari: string; prevSampai: string; hari: number };
/** N hari terakhir yang berakhir hari ini, plus rentang pembanding N hari tepat sebelumnya. */
export function rentangHari(n: number, now = Date.now()): Rentang2 {
  const sampai = todayKey(now); const dari = tambahHari(sampai, -(n - 1));
  const prevSampai = tambahHari(dari, -1); const prevDari = tambahHari(prevSampai, -(n - 1));
  return { dari, sampai, prevDari, prevSampai, hari: n };
}
export function rentangRiwayat(p: PeriodeRiwayat, now = Date.now()): { dari: string; sampai: string } {
  const sampai = todayKey(now);
  return { dari: p === 'hari' ? sampai : p === 'bulan' ? awalBulan(sampai) : tambahHari(sampai, -6), sampai };
}
/** "15–21 Desember" · "21 Desember" · "30 November – 6 Desember". */
export function labelRentangPanjang(dari: string, sampai: string): string {
  if (dari === sampai) return `${Number(dari.slice(8))} ${bln(dari)}`;
  const d1 = Number(dari.slice(8)), d2 = Number(sampai.slice(8));
  return dari.slice(0, 7) === sampai.slice(0, 7) ? `${d1}–${d2} ${bln(sampai)}` : `${d1} ${bln(dari)} – ${d2} ${bln(sampai)}`;
}
/** "24 Nov – 21 Des". */
export const labelRentangPendek = (dari: string, sampai: string) => `${Number(dari.slice(8))} ${blnPendek(dari)} – ${Number(sampai.slice(8))} ${blnPendek(sampai)}`;
/** "Hari ini · Senin, 21 Desember" · "Kemarin · Minggu, 20 Desember" · "Sabtu, 19 Desember". */
export function judulHari(key: string, hariIni: string): string {
  const d = `${HARI_PANJANG[indeksHari(key)]}, ${Number(key.slice(8))} ${bln(key)}`;
  return key === hariIni ? `Hari ini · ${d}` : key === tambahHari(hariIni, -1) ? `Kemarin · ${d}` : d;
}

// ───────────────────────── agregasi ─────────────────────────
const fokus = (s: Sesi) => s.kind === 'focus';
const manual = (s: Sesi) => s.source === 'manual';

export type RingkasRiwayat = { total: number; dariTimer: number; manual: number; rataSesiTimer: number; jumlahTimer: number };
/** total = semua fokus (timer + manual). rata-rata sesi hanya dari sesi timer yang sudah selesai. Istirahat tidak dihitung. */
export function ringkasRiwayat(sesi: Sesi[], now = Date.now()): RingkasRiwayat {
  let dariTimer = 0, man = 0, n = 0;
  for (const s of sesi) {
    if (!fokus(s)) continue;
    const d = detik(s, now);
    if (manual(s)) man += d; else { dariTimer += d; if (s.ended_at) n++; }
  }
  const selesaiTimer = sesi.filter((s) => fokus(s) && !manual(s) && s.ended_at).reduce((a, s) => a + detik(s, now), 0);
  return { total: dariTimer + man, dariTimer, manual: man, rataSesiTimer: n ? Math.round(selesaiTimer / n) : 0, jumlahTimer: n };
}

export type SegmenProject = { id: string | null; nama: string; detik: number };
/** Detik fokus per project (urut terbesar dulu). Sesi tanpa project dikelompokkan ke "Tanpa project". */
export function perProject(sesi: Sesi[], now = Date.now()): SegmenProject[] {
  const m = new Map<string, SegmenProject>();
  for (const s of sesi) {
    if (!fokus(s)) continue;
    const k = s.project_id ?? s.project_name ?? '';
    const cur = m.get(k) ?? { id: s.project_id ?? null, nama: s.project_name ?? 'Tanpa project', detik: 0 };
    cur.detik += detik(s, now); m.set(k, cur);
  }
  return [...m.values()].filter((x) => x.detik > 0).sort((a, b) => b.detik - a.detik || a.nama.localeCompare(b.nama));
}

export type BatangData = { key: string; label: string; sub: string; total: number; segmen: SegmenProject[] };
/** Satu batang per hari (fokus, tersusun per project). */
export function batangPerHari(sesi: Sesi[], dari: string, sampai: string, labelPanjang: boolean, now = Date.now()): BatangData[] {
  const out: BatangData[] = [];
  for (let k = dari, n = 0; k <= sampai && n < 400; k = tambahHari(k, 1), n++) {
    const hariIni = sesi.filter((s) => wibKey(s.started_at) === k);
    const seg = perProject(hariIni, now); const total = seg.reduce((a, x) => a + x.detik, 0);
    out.push({ key: k, label: labelPanjang ? `${HARI3[indeksHari(k)]} ${Number(k.slice(8))}` : String(Number(k.slice(8))), sub: jam(total), total, segmen: seg });
  }
  return out;
}
/** Satu batang per jam pada satu hari (untuk tab "Hari"). Rentang jam melebar sesuai data, minimal 08–17. */
export function batangPerJam(sesi: Sesi[], now = Date.now()): BatangData[] {
  const sl = irisJam(sesi.filter(fokus), now); let a = 8, b = 17;
  for (const x of sl) { a = Math.min(a, x.jam); b = Math.max(b, x.jam); }
  const out: BatangData[] = [];
  for (let h = a; h <= b; h++) {
    const m = new Map<string, SegmenProject>();
    for (const x of sl.filter((y) => y.jam === h)) { const k = x.sesi.project_id ?? x.sesi.project_name ?? ''; const c = m.get(k) ?? { id: x.sesi.project_id ?? null, nama: x.sesi.project_name ?? 'Tanpa project', detik: 0 }; c.detik += x.detik; m.set(k, c); }
    const seg = [...m.values()].sort((p, q) => q.detik - p.detik); const total = seg.reduce((p, x) => p + x.detik, 0);
    out.push({ key: String(h), label: String(h).padStart(2, '0'), sub: jam(total), total, segmen: seg });
  }
  return out;
}

/** Memecah tiap sesi menjadi irisan per jam (WIB), supaya sesi 10.40–11.20 terbagi benar ke jam 10 dan 11. */
export function irisJam(sesi: Sesi[], now = Date.now()): { sesi: Sesi; hari: string; jam: number; detik: number }[] {
  const out: { sesi: Sesi; hari: string; jam: number; detik: number }[] = [];
  for (const s of sesi) {
    const a = Date.parse(s.started_at) + WIB_MS; const b = (s.ended_at ? Date.parse(s.ended_at) : now) + WIB_MS;
    for (let t = a; t < b; ) {
      const akhirJam = Math.floor(t / 3600_000) * 3600_000 + 3600_000; const potong = Math.min(b, akhirJam);
      const d = new Date(t); out.push({ sesi: s, hari: d.toISOString().slice(0, 10), jam: d.getUTCHours(), detik: Math.round((potong - t) / 1000) });
      t = potong;
    }
  }
  return out;
}

export type Peta = { jam0: number; jam1: number; sel: number[][]; maks: number };
/** Peta panas: detik fokus per hari-dalam-pekan (baris 0 = Senin) × jam. Rentang jam melebar bila ada data di luar 08–17 (maks. 06–22). */
export function petaFokus(sesi: Sesi[], now = Date.now()): Peta {
  const sl = irisJam(sesi.filter(fokus), now); let j0 = 8, j1 = 17;
  for (const x of sl) { j0 = Math.min(j0, x.jam); j1 = Math.max(j1, x.jam); }
  j0 = Math.max(6, j0); j1 = Math.min(22, j1);
  const sel = Array.from({ length: 7 }, () => Array.from({ length: j1 - j0 + 1 }, () => 0));
  let maks = 0;
  for (const x of sl) { if (x.jam < j0 || x.jam > j1) continue; const r = indeksHari(x.hari); sel[r][x.jam - j0] += x.detik; maks = Math.max(maks, sel[r][x.jam - j0]); }
  return { jam0: j0, jam1: j1, sel, maks };
}
/** Tingkat warna 0–4. 0 = tidak ada fokus (kurang dari 1 menit). */
export const tingkat = (d: number, maks: number): 0 | 1 | 2 | 3 | 4 => (d < 60 || maks <= 0 ? 0 : (Math.min(4, 1 + Math.floor((d / maks) * 3.999)) as 1 | 2 | 3 | 4));

export type TitikGrafik = { key: string; label: string; fokus: number };
/** 7 hari → satu titik per hari. Lebih panjang → satu titik per pekan penuh (Senin–Minggu). */
export function seriFokus(hari: Hari[]): { titik: TitikGrafik[]; mingguan: boolean } {
  if (hari.length <= 7) return { mingguan: false, titik: hari.map((h) => ({ key: h.key, label: `${HARI3[indeksHari(h.key)]} ${Number(h.key.slice(8))}`, fokus: h.fokus })) };
  const m = new Map<string, TitikGrafik & { n: number }>();
  for (const h of hari) { const k = awalPekan(h.key); const c = m.get(k) ?? { key: k, label: `${Number(k.slice(8))} ${blnPendek(k)}`, fokus: 0, n: 0 }; c.fokus += h.fokus; c.n++; m.set(k, c); }
  // Pekan yang belum penuh (awal/akhir rentang) membuat grafik tampak anjlok; dibuang bila masih ada ≥ 3 pekan penuh.
  const semua = [...m.values()]; const penuh = semua.filter((c) => c.n === 7);
  return { mingguan: true, titik: (penuh.length >= 3 ? penuh : semua).map(({ key, label, fokus }) => ({ key, label, fokus })) };
}
/** "Puncak di pekan 23 November, lalu turun tiga pekan berturut-turut." (atau naik/stabil). Kosong bila titik < 3. */
export function ringkasSeri(titik: TitikGrafik[], mingguan: boolean): string {
  if (titik.length < 3 || titik.every((t) => t.fokus === 0)) return '';
  let p = 0; titik.forEach((t, i) => { if (t.fokus > titik[p].fokus) p = i; });
  const satuan = mingguan ? 'pekan' : 'hari'; const k = titik[p].key;
  const sebut = mingguan ? `pekan ${Number(k.slice(8))} ${bln(k)}` : `${HARI_PANJANG[indeksHari(k)]} ${Number(k.slice(8))} ${blnPendek(k)}`;
  let turun = 0; for (let i = titik.length - 1; i > p && titik[i].fokus < titik[i - 1].fokus; i--) turun++;
  const tail = p === titik.length - 1 ? ', dan masih naik' : turun >= 2 ? `, lalu turun ${kata(turun)} ${satuan} berturut-turut` : '';
  return `Puncak di ${sebut}${tail}.`;
}

// ───────────────────────── pembandingan ─────────────────────────
export type Delta = { arah: 'naik' | 'turun' | 'sama' | 'belum'; nilai: number };
/** Persentase perubahan (null bila pembanding nol → "belum ada pembanding"). */
export function bandingPersen(kini: number, lalu: number): Delta {
  if (lalu <= 0) return kini > 0 ? { arah: 'belum', nilai: 0 } : { arah: 'sama', nilai: 0 };
  const p = Math.round(((kini - lalu) / lalu) * 100);
  return p === 0 ? { arah: 'sama', nilai: 0 } : { arah: p > 0 ? 'naik' : 'turun', nilai: Math.abs(p) };
}
export function bandingSelisih(kini: number, lalu: number): Delta {
  const d = kini - lalu; return d === 0 ? { arah: 'sama', nilai: 0 } : { arah: d > 0 ? 'naik' : 'turun', nilai: Math.abs(d) };
}
/** "25,5" dari detik. Satu desimal koma. */
export const jamDesimal = (sec: number) => (Math.round((sec / 3600) * 10) / 10).toString().replace('.', ',');
const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
export const kata = (n: number) => (n >= 0 && n < KATA.length ? KATA[n] : String(n));
const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ───────────────────────── pola kerja ─────────────────────────
export type Jendela = { mulai: number; selesai: number; rata: number; n: number };
/** Jendela 2 jam dengan rata-rata sesi fokus terpanjang (sesi dikelompokkan menurut jam mulainya). Butuh ≥ 3 sesi di jendela. */
export function jendelaTerpanjang(sesi: Sesi[], now = Date.now()): Jendela | null {
  const f = sesi.filter((s) => fokus(s) && !manual(s) && s.ended_at); let terbaik: Jendela | null = null;
  for (let h = 0; h <= 22; h++) {
    const di = f.filter((s) => { const j = jamWib(s.started_at); return j === h || j === h + 1; });
    if (di.length < 3) continue;
    const rata = Math.round(di.reduce((a, s) => a + detik(s, now), 0) / di.length);
    if (!terbaik || rata > terbaik.rata || (rata === terbaik.rata && di.length > terbaik.n)) terbaik = { mulai: h, selesai: h + 2, rata, n: di.length };
  }
  return terbaik;
}
export const bagianHari = (jamMulai: number) => (jamMulai < 11 ? 'pagi hari' : jamMulai < 15 ? 'siang hari' : jamMulai < 18 ? 'sore hari' : 'malam hari');
const jj = (h: number) => `${String(h).padStart(2, '0')}.00`;

export type PolaHari = { rendah: string; tinggi: string; persen: number };
/** Rata-rata fokus per hari-dalam-pekan (hanya tanggal yang punya fokus). Mengembalikan pola bila hari terendah ≥ 20% di bawah tertinggi (min. 2 tanggal tiap hari). */
export function polaHariPekan(hari: Hari[]): PolaHari | null {
  const tot = Array(7).fill(0), n = Array(7).fill(0);
  for (const h of hari) if (h.fokus > 0) { const i = indeksHari(h.key); tot[i] += h.fokus; n[i]++; }
  const ok = tot.map((t, i) => ({ i, rata: n[i] >= 2 ? t / n[i] : -1 })).filter((x) => x.rata > 0);
  if (ok.length < 2) return null;
  const tinggi = ok.reduce((a, b) => (b.rata > a.rata ? b : a)); const rendah = ok.reduce((a, b) => (b.rata < a.rata ? b : a));
  const persen = Math.round((1 - rendah.rata / tinggi.rata) * 100);
  return persen >= 20 ? { rendah: HARI_PANJANG[rendah.i], tinggi: HARI_PANJANG[tinggi.i], persen } : null;
}

// ───────────────────────── tugas ─────────────────────────
export type TugasInsight = { id: string; status: string; due_at: string | null; updated_at: string; archived_at?: string | null; project_id: string | null; project_name: string | null };
const TUTUP = ['completed', 'cancelled'];
export type MetrikTugas = { selesai: number; tepatWaktu: number | null; denominator: number; terlambat: number; aktif: number };
/** selesai = status Selesai yang terakhir berubah dalam [dari, sampai] (updated_at; review disetujui mengisinya). tepatWaktu = % yang selesai ≤ tenggat (hanya tugas bertenggat). */
export function metrikTugas(tugas: TugasInsight[], dari: string, sampai: string, now = Date.now()): MetrikTugas {
  const aktifT = tugas.filter((t) => !t.archived_at);
  const selesai = aktifT.filter((t) => t.status === 'completed' && wibKey(t.updated_at) >= dari && wibKey(t.updated_at) <= sampai);
  const bertenggat = selesai.filter((t) => t.due_at); const tepat = bertenggat.filter((t) => Date.parse(t.updated_at) <= Date.parse(t.due_at!)).length;
  const terbuka = aktifT.filter((t) => !TUTUP.includes(t.status));
  return {
    selesai: selesai.length, denominator: bertenggat.length, tepatWaktu: bertenggat.length ? Math.round((tepat / bertenggat.length) * 100) : null,
    terlambat: terbuka.filter((t) => t.due_at && Date.parse(t.due_at) < now).length, aktif: terbuka.length,
  };
}
export type TerlambatProject = { id: string | null; nama: string; terlambat: number; total: number };
/** Per project: tugas terbuka yang lewat tenggat dibanding semua tugas project itu (tanpa yang dibatalkan/diarsipkan). Urut: terlambat terbanyak. */
export function terlambatPerProject(tugas: TugasInsight[], now = Date.now()): TerlambatProject[] {
  const m = new Map<string, TerlambatProject>();
  for (const t of tugas) {
    if (t.archived_at || t.status === 'cancelled' || !t.project_id) continue;
    const c = m.get(t.project_id) ?? { id: t.project_id, nama: t.project_name ?? 'Project', terlambat: 0, total: 0 };
    c.total++; if (!TUTUP.includes(t.status) && t.due_at && Date.parse(t.due_at) < now) c.terlambat++; m.set(t.project_id, c);
  }
  return [...m.values()].sort((a, b) => b.terlambat - a.terlambat || b.terlambat / b.total - a.terlambat / a.total || a.nama.localeCompare(b.nama));
}

// ───────────────────────── kalimat otomatis ─────────────────────────
export type Pengamatan = { teks: { t: string; tebal?: boolean }[]; saran: string };
export type Judul = { awal: string; miring: string; akhir: string };
export type Narasi = { judul: Judul; jumlahPola: number; pengamatan: Pengamatan[] };

/** Menyusun judul besar + 3 pengamatan dari data. Hanya deskripsi — tanpa peringkat atau target. */
export function susunNarasi(sesi: Sesi[], hari: Hari[], proj: TerlambatProject[], now = Date.now()): Narasi {
  const jend = jendelaTerpanjang(sesi, now); const pola = polaHariPekan(hari);
  const buruk = proj.find((p) => p.terlambat > 0) ?? null;
  const pengamatan: Pengamatan[] = [];
  if (jend) pengamatan.push({ teks: [{ t: 'Sesi paling panjang terjadi antara ' }, { t: `${jj(jend.mulai)} dan ${jj(jend.selesai)}`, tebal: true }, { t: `, rata-rata ${Math.round(jend.rata / 60)} menit.` }], saran: 'Jadwalkan tugas berat di jam ini.' });
  if (buruk) {
    const lain = proj.filter((p) => p !== buruk).slice(0, 2).map((p) => `${p.nama}: ${p.terlambat} dari ${p.total}.`).join(' ');
    pengamatan.push({ teks: [{ t: `${kapital(kata(buruk.terlambat))} dari ${kata(buruk.total)} tugas ` }, { t: buruk.nama, tebal: true }, { t: ' melewati tenggat.' }], saran: lain || 'Pertimbangkan meninjau ulang tenggatnya.' });
  }
  if (pola) pengamatan.push({ teks: [{ t: 'Jam fokus hari ' }, { t: pola.rendah, tebal: true }, { t: ` ${pola.persen}% lebih rendah daripada ${pola.tinggi}.` }], saran: `Pertimbangkan menaruh rapat di hari ${pola.rendah}.` });
  const jumlahPola = (jend ? 1 : 0) + (buruk ? 1 : 0);
  let judul: Judul;
  if (jend && buruk) judul = { awal: 'Fokusmu paling kuat di ', miring: bagianHari(jend.mulai), akhir: `, tetapi tugas ${buruk.nama} masih sering terlambat.` };
  else if (jend) judul = { awal: 'Fokusmu paling kuat di ', miring: bagianHari(jend.mulai), akhir: proj.length ? ', dan tenggatmu terjaga.' : '.' };
  else if (buruk) judul = { awal: 'Beberapa tugas ', miring: buruk.nama, akhir: ' melewati tenggat.' };
  else judul = { awal: 'Belum cukup data untuk ', miring: 'membaca polamu', akhir: '.' };
  return { judul, jumlahPola, pengamatan };
}
export const subJudul = (jumlahPola: number, hari: number) =>
  jumlahPola === 0 ? `Catat beberapa sesi fokus lagi; pola muncul setelah ada cukup data dalam ${hari} hari terakhir.`
  : `${kapital(kata(jumlahPola))} pola yang paling menonjol dari catatan waktu dan tenggat dalam ${hari} hari terakhir.`;
