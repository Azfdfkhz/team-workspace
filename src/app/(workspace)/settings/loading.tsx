import { Bar, Block, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-36" /><Bar className="mb-6 mt-2 h-10 w-56" />
      <div className="space-y-4">{[0, 1, 2].map((i) => <Card key={i}><Bar className="h-5 w-48" /><div className="mt-4 grid gap-4 sm:grid-cols-2"><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /></div><Pil h="h-10" w="mt-4 w-28" /></Card>)}</div>
    </Shell>
  );
}
