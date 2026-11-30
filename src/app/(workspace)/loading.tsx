// Tampilan sementara yang muncul LANGSUNG saat pindah menu,
// selagi data halaman tujuan masih diambil dari server (Supabase).
// Tanpa file ini, layar terasa "diam" sampai semua data siap.
export default function Loading() {
  // animate-pulse = berdenyut pelan; motion-reduce:animate-none = tidak berdenyut
  // bagi pengguna yang mematikan animasi di perangkatnya (aksesibilitas).
  const denyut = 'animate-pulse motion-reduce:animate-none';
  // bg-skeleton = abu-abu kehijauan yang cukup terlihat di atas latar halaman.
  // bg-skeleton/60 = warna yang sama tetapi 60% pekat, untuk kotak besar.
  const kecil = `${denyut} bg-skeleton`;
  const besar = `${denyut} bg-skeleton/60`;
  return (
    // role="status" + sr-only: pembaca layar mengumumkan "Memuat halaman…"
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Memuat halaman…</span>
      {/* Meniru bentuk judul dan sub-judul halaman */}
      <div className={`h-7 w-48 rounded-lg ${kecil}`} />
      <div className={`mt-3 h-4 w-72 max-w-full rounded ${kecil}`} />
      {/* Empat kartu angka */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-24 rounded-2xl ${besar}`} />
        ))}
      </div>
      {/* Daftar atau tabel besar di bawahnya */}
      <div className={`mt-6 h-48 rounded-2xl ${besar}`} />
    </div>
  );
}