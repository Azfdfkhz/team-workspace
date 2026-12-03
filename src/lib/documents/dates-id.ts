// Tanggal gaya Indonesia ("10 Juni 2025") <-> ISO ("2025-06-10"). Murni, tanpa zona waktu.
export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const ALIAS: Record<string, number> = {
  jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};

const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
function iso(y: number, m: number, d: number): string | null {
  if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m))) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Menerima "10 Juni 2025", "10 jun 2025", "10/06/2025", "10-06-2025", "2025-06-10". Mengembalikan ISO atau null. */
export function parseDateId(text: string): string | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, ' ');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);          // gaya Indonesia: hari/bulan/tahun
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2}) ([a-z]+)\.? (\d{4})$/.exec(s);
  if (m && ALIAS[m[2]]) return iso(+m[3], ALIAS[m[2]], +m[1]);
  return null;
}

export function formatDateId(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  return `${+m[3]} ${MONTHS_ID[+m[2] - 1] ?? m[2]} ${m[1]}`;
}

/** Apakah teks berbentuk tanggal? (dipakai untuk mendeteksi sel Status yang salah isi) */
export const looksLikeDate = (text: string) => parseDateId(text) !== null || /^\d{1,2}[ /.-][A-Za-z]{3,9}\.?([ /.-]\d{2,4})?$/.test(text.trim());
