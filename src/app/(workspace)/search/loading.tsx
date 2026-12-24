import { Bar, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-36" /><Bar className="mb-6 mt-2 h-10 w-56" />
      <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <Card key={i} className="flex justify-between gap-3 py-3"><Bar className="h-4 w-1/2" /><Pil w="w-20" /></Card>)}</div>
    </Shell>
  );
}
