import { Bar, Block, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-36" /><Bar className="mb-6 mt-2 h-10 w-56" />
      <Card className="mb-4 flex flex-wrap gap-2"><Block className="h-11 min-w-48 flex-1 rounded-xl" /><Pil h="h-11" w="w-32" /></Card>
      <Card className="divide-y divide-line !p-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-center gap-3 py-3"><Block className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-4 w-2/3" /><Bar className="mt-2 h-3 w-1/3" /></div></div>)}</Card>
    </Shell>
  );
}
