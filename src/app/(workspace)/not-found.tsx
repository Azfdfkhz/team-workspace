import Link from 'next/link';
import Icon from '@/components/Icon';

export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 flex max-w-lg flex-col items-center gap-3 px-6 py-12 text-center">
      <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sunken text-muted"><Icon name="search" className="h-6 w-6" /></span>
      <h1 className="text-lg font-semibold text-ink">Halaman tidak ditemukan</h1>
      <p className="max-w-md text-sm leading-6 text-muted">Tautan ini mungkin salah, atau tugas/dokumennya sudah dihapus atau Anda tidak punya akses.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2"><Link href="/" className="btn btn-primary">Kembali ke Dashboard</Link><Link href="/search" className="btn">Cari</Link></div>
    </div>
  );
}
