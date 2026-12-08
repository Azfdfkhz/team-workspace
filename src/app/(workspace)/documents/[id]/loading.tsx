import { Bar, Block, Card, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-5 flex items-center gap-4"><Block className="h-10 w-28 rounded-xl" /><div className="min-w-0 flex-1"><Bar className="h-8 w-2/5" /><Bar className="mt-2.5 h-4 w-1/4" /></div></div>
      <Card className="space-y-3 sm:!p-8">{[0, 1, 2, 3, 4, 5].map((i) => <Bar key={i} className={`h-4 ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />)}<Block className="h-40 rounded-2xl" /></Card>
    </Shell>
  );
}
