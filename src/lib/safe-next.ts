/** Tujuan setelah login (?next=) datang dari URL, jadi tidak dipercaya: hanya alamat di aplikasi ini yang diterima.
 *  Menolak javascript:, https://situs-lain, //situs-lain, dan /\situs-lain. */
export function safeNext(raw: string | null | undefined, origin: string): string {
  if (!raw || !raw.startsWith('/')) return '/';
  try {
    const base = new URL(origin);
    const u = new URL(raw, base);
    const path = `${u.pathname}${u.search}${u.hash}`;
    // "/..//situs-lain" diringkas URL menjadi "//situs-lain", yang oleh browser dibaca sebagai situs luar.
    return u.origin === base.origin && !path.startsWith('//') ? path : '/';
  } catch {
    return '/';
  }
}
