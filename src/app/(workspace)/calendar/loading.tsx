import { Bar, Block, Panel, Pil, Shell } from '@/components/Skeleton';

// Kerangka Kalender: kartu kisi bulan + panel tanggal 384px.
export default function Loading() {
  return (
    <Shell>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_384px]">
        <Panel className="min-w-0">
          <div className="mb-5 flex items-center justify-between gap-3"><Bar className="h-6 w-44" /><div className="flex gap-1.5"><Pil w="w-16" /><Pil w="w-16" /><Pil w="w-16" /></div></div>
          <div className="mb-2 grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }).map((_, i) => <Bar key={i} className="mx-auto h-3 w-8" />)}</div>
          <div className="grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }).map((_, i) => <Block key={i} className="h-20 rounded-xl" />)}</div>
        </Panel>
        <Panel><Bar className="h-5 w-40" /><Bar className="mt-2.5 h-3 w-56 max-w-full" />
          <div className="mt-5 space-y-5">{[0, 1, 2].map((i) => <div key={i} className="flex items-start gap-3"><Block className="h-5 w-5 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Bar className="h-4 w-4/5" /><Bar className="h-3 w-1/2" /></div></div>)}</div>
          <Block className="mt-6 h-12 rounded-2xl" /></Panel>
      </div>
    </Shell>
  );
}
