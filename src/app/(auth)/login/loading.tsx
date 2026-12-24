import { Bar, Block, Card, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="grid min-h-screen bg-canvas lg:grid-cols-2"><div className="hidden p-10 lg:block"><Block className="h-full rounded-3xl" /></div><div className="mx-auto flex w-full max-w-md flex-col justify-center gap-4 p-6"><Bar className="h-10 w-48" /><Block className="h-12 rounded-2xl" /><Card className="space-y-4 !p-6"><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /></Card></div></div>
    </Shell>
  );
}
