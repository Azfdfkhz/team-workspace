import { notFound } from 'next/navigation';
import { JudulField, TenggatField, PicPicker } from '@/components/task/BuatTugasFields';
import ChecklistInput from '@/components/task/ChecklistInput';
import { PRIORITY } from '@/components/ui';

/** Pratinjau dev-only komponen form Buat tugas (data contoh). 404 di produksi. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  const ang = [{ id: '1', nama: 'Adi Pratama', email: 'a@x.id', role: 'leader' }, { id: '2', nama: 'Rina Putri', email: 'r@x.id', role: 'member' }, { id: '3', nama: 'Bayu Nugraha', email: 'b@x.id', role: 'member' }];
  return (
    <div className="mx-auto max-w-6xl p-8">
      <header className="border-b-2 border-ink pb-6"><p className="text-sm text-muted">Tugas Saya / Buat tugas</p><h1 className="page-title mt-3">Tugas baru</h1></header>
      <div className="mt-8 grid items-start gap-14 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-10"><JudulField /><textarea rows={5} className="input" placeholder="Deskripsi" /><div><p className="label">Daftar periksa</p><div className="mt-3"><ChecklistInput /></div></div></div>
        <aside className="rounded-lg border border-line bg-surface p-6"><h2 className="section-title-sm">Rincian</h2>
          <div className="mt-5 space-y-6"><PicPicker anggota={ang} /><TenggatField defaultDate="2026-12-24" />
            <div className="grid grid-cols-4 overflow-hidden rounded border border-line">{Object.values(PRIORITY).map((v, i) => <span key={v} className={`flex h-10 items-center justify-center border-b-2 text-sm ${i === 1 ? 'border-primary bg-primary-soft text-primary-dark' : 'border-transparent text-muted'}`}>{v}</span>)}</div></div></aside>
      </div>
    </div>);
}
