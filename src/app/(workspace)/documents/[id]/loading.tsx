import { Bar, Block, Card, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-8 flex flex-wrap items-end gap-4 border-b border-line pb-6"><div className="min-w-0 flex-1 basis-56"><Bar className="h-4 w-32" /><Bar className="mt-3 h-10 w-3/5 sm:h-14" /><Bar className="mt-2 h-4 w-1/3" /></div><Block className="h-11 w-44 rounded-full" /></div>
      <div className="grid items-start gap-5 lg:grid-cols-[200px_minmax(0,1fr)] 2xl:grid-cols-[200px_minmax(0,1fr)_260px]">
        <div><Bar className="h-4 w-24" />{[0, 1, 2, 3].map((i) => <Bar key={i} className="mt-3 h-4 w-36" />)}</div>
        <Card className="space-y-3 sm:!p-8">{[0, 1, 2, 3, 4, 5].map((i) => <Bar key={i} className={`h-4 ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />)}<Block className="h-40 rounded-2xl" /></Card>
        <Card className="space-y-3 lg:col-start-2 2xl:col-start-auto"><Bar className="h-5 w-36" /><Bar className="h-4 w-full" /><Bar className="h-4 w-4/5" /></Card>
      </div>
    </Shell>
  );
}
