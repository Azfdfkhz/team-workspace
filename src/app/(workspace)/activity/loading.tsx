import { Bar, Block, Card, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-36" /><Bar className="mb-6 mt-2 h-10 w-56" />
      <Card className="divide-y divide-line !p-3">{[0, 1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="flex items-center gap-3 py-3"><Block className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-4 w-2/3" /><Bar className="mt-2 h-3 w-1/3" /></div></div>)}</Card>
    </Shell>
  );
}
