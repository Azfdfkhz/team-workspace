import { Bar, BarisTugas, Block, Shell } from '@/components/Skeleton';

// Meniru Tugas Saya: judul besar, tab bergaris, daftar berkelompok + kolom ringkasan 340px.
export default function Loading() {
  return (
    <Shell>
      <div className="mb-8"><Bar className="h-4 w-36" /><Bar className="mt-3 h-12 w-64" /><Bar className="mt-3 h-5 w-96 max-w-full" /></div>
      <div className="mb-10 flex gap-7 overflow-hidden border-b border-line pb-3">{[0, 1, 2, 3, 4].map((i) => <Bar key={i} className="h-5 w-20 shrink-0" />)}</div>
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1fr)_340px] xl:gap-x-20">
        <div className="min-w-0 space-y-12">{[3, 2].map((n, k) => (
          <div key={k}><div className="border-b border-ink pb-3"><Bar className="h-6 w-40" /></div>{Array.from({ length: n }).map((_, i) => <BarisTugas key={i} />)}</div>))}</div>
        <div className="space-y-12">
          <div><div className="border-b border-ink pb-3"><Bar className="h-6 w-40" /></div><div className="mt-6 flex h-36 items-end gap-3">{['h-1/3', 'h-2/3', 'h-full', 'h-1/2', 'h-3/4', 'h-1/4', 'h-1/4'].map((h, i) => <Block key={i} className={`flex-1 rounded-t ${h}`} />)}</div><Bar className="mt-5 h-4 w-3/4" /></div>
          <div><div className="border-b border-ink pb-3"><Bar className="h-6 w-32" /></div>{[0, 1, 2].map((i) => <div key={i} className="border-b border-line py-4"><Bar className="h-4 w-2/3" /><Block className="mt-2 h-0.5" /></div>)}</div>
        </div>
      </div>
    </Shell>
  );
}
