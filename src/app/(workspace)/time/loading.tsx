import { Bar, Block, Card, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-36" /><Bar className="mb-6 mt-2 h-10 w-56" />
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i}><Bar className="h-12 w-20" /><Bar className="mt-2 h-4 w-28" /></div>)}</div>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]"><div><Card className="divide-y divide-line !p-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-3 py-3"><Block className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-4 w-2/3" /><Bar className="mt-2 h-3 w-1/3" /></div></div>)}</Card></div><div className="space-y-8">{[0, 1].map((i) => <div key={i}><Bar className="h-6 w-40" /><Bar className="mt-4 h-4 w-full" /><Bar className="mt-2 h-4 w-3/4" /></div>)}</div></div>
    </Shell>
  );
}
