import { Bar, Block, Panel, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><Bar className="h-3.5 w-56" /><Bar className="mt-3 h-8 w-40" /></div><Block className="h-11 w-40 rounded-xl" /></div>
      <div className="mb-5 flex flex-wrap gap-2"><Pil w="w-24" /><Pil w="w-20" /><Pil w="w-28" /><Pil w="w-20" /></div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Panel key={i} className="flex min-h-[200px] flex-col rounded-[28px] sm:p-6">
            <div className="flex items-start gap-4"><Block className="h-14 w-14 shrink-0 rounded-2xl" /><div className="flex-1 space-y-2.5"><Bar className="h-4 w-4/5" /><Bar className="h-3 w-1/3" /></div></div>
            <Block className="mt-4 h-6 w-24 rounded-full" /><Bar className="mt-auto h-3 w-40" />
          </Panel>))}
      </div>
    </Shell>
  );
}
