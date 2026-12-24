import { Bar, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="mb-4 h-10 w-44" /><Pil h="h-11" w="w-72" />
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Card key={i}><Bar className="h-5 w-1/2" /><Bar className="mt-3 h-4 w-3/4" /><Pil w="w-36" /></Card>)}</div>
    </Shell>
  );
}
