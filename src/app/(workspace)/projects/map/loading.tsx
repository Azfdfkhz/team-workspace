import { Bar, Block, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="mb-4 h-10 w-52" /><Block className="h-24 rounded-2xl" />
      <div className="ml-5 border-l-2 border-line pt-4">{[0, 1].map((i) => <div key={i} className="mb-4 pl-6"><Card><div className="flex justify-between gap-3"><Bar className="h-6 w-40" /><Pil w="w-32" /></div><Bar className="mt-3 h-4 w-56" /><Block className="my-3 h-1.5 rounded-full" /><Bar className="h-4 w-24" /></Card></div>)}</div>
    </Shell>
  );
}
