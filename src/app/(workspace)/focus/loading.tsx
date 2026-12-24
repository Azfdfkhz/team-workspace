import { Bar, Block, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="space-y-8 lg:pr-5">
        <div className="flex items-end justify-between gap-4"><div><Bar className="h-5 w-36" /><Bar className="mt-2 h-10 w-32" /></div><Pil h="h-11" w="w-32" /></div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-h-[560px] flex-col items-center rounded-[28px] border border-line bg-surface px-5 py-8"><Pil h="h-12" w="w-64" /><Bar className="mt-12 h-16 w-72 max-w-full sm:h-28 sm:w-[30rem]" /><Block className="mt-12 h-20 w-20 rounded-full" /><div className="mt-auto flex gap-2.5"><Pil h="h-10" w="w-40" /><Pil h="h-10" w="w-32" /></div></div>
          <div className="space-y-10">{[0, 1, 2].map((i) => <div key={i}><Bar className="h-8 w-44" /><Bar className="mt-4 h-4 w-full" /><Bar className="mt-2 h-4 w-2/3" /></div>)}</div>
        </div>
      </div>
    </Shell>
  );
}
