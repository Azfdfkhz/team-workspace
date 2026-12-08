import { Bar, Block, Card, Pil, Shell } from '@/components/Skeleton';

// Meniru Detail tugas: kartu kepala (breadcrumb, judul 26px + badge, chip info, stepper) lalu dua kolom (isi + aside 340px), semua `.card`.
export default function Loading() {
  return (
    <Shell>
      <Card className="mb-4 space-y-6 sm:!p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1"><Bar className="h-3.5 w-52" /><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2"><Bar className="h-8 w-3/5 max-w-lg" /><Block className="h-6 w-24 rounded-full" /></div></div>
          <Block className="h-10 w-28 rounded-xl" />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line pt-5"><Pil w="w-32" /><Pil w="w-28" /><Pil w="w-36" /><Pil w="w-32" /></div>
        <div className="px-1 sm:px-4"><div className="flex items-center justify-between gap-2">{[0, 1, 2, 3].map((i) => <Block key={i} className="h-7 w-7 rounded-full" />)}</div></div>
        <Bar className="mx-auto h-4 w-64 max-w-full" />
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Card><Bar className="mb-3 h-5 w-24" /><Bar className="h-4 w-full" /><Bar className="mt-2 h-4 w-11/12" /><Bar className="mt-2 h-4 w-2/3" /></Card>
          <Card><Bar className="mb-3 h-5 w-24" />{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3 py-2"><Block className="h-5 w-5 rounded-md" /><Bar className="h-4 flex-1" /></div>)}</Card>
        </div>
        <div className="space-y-4"><Card className="space-y-4"><Bar className="h-5 w-28" /><Block className="h-24 rounded-2xl" /><Block className="h-10 rounded-xl" /></Card><Card><Bar className="mb-3 h-5 w-24" />{[0, 1, 2].map((i) => <div key={i} className="flex items-start gap-3 py-2"><Block className="h-8 w-8 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-4 w-full" /><Bar className="mt-1.5 h-3 w-1/3" /></div></div>)}</Card></div>
      </div>
    </Shell>
  );
}
