import { Bar, Block, Panel, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-5 flex items-center gap-4"><Block className="h-11 w-28 rounded-full" /><div className="flex-1"><Bar className="h-7 w-2/5" /><Bar className="mt-2.5 h-3 w-1/4" /></div></div>
      <Panel className="space-y-3 sm:p-8">{[0, 1, 2, 3, 4, 5].map((i) => <Bar key={i} className="h-4" />)}<Block className="h-40 rounded-2xl" /></Panel>
    </Shell>
  );
}
