import { Bar, Block, Panel, Pil, Shell } from '@/components/Skeleton';

// Kerangka Detail tugas: kartu kepala (judul + chip + tahap) lalu dua kolom (isi + 340px).
export default function Loading() {
  return (
    <Shell>
      <Panel className="mb-4 mt-3 space-y-5">
        <Bar className="h-3.5 w-24" /><Bar className="h-8 w-3/5" />
        <div className="flex flex-wrap gap-2"><Pil w="w-28" /><Pil w="w-32" /><Pil w="w-36" /><Pil w="w-28" /></div>
        <Block className="h-10 rounded-2xl" />
      </Panel>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4"><Panel className="space-y-3"><Bar className="h-5 w-28" /><Bar className="h-3.5 w-full" /><Bar className="h-3.5 w-11/12" /><Bar className="h-3.5 w-2/3" /></Panel>
          <Panel className="space-y-3"><Bar className="h-5 w-24" />{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3"><Block className="h-5 w-5 rounded-md" /><Bar className="h-4 flex-1" /></div>)}</Panel></div>
        <div className="space-y-4"><Panel className="space-y-3"><Bar className="h-5 w-24" /><Block className="h-20 rounded-2xl" /></Panel><Panel className="space-y-3"><Bar className="h-5 w-20" /><Bar className="h-3.5 w-full" /><Bar className="h-3.5 w-3/4" /></Panel></div>
      </div>
    </Shell>
  );
}
