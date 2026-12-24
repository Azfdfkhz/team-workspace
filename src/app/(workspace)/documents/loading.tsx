import { Bar, Block, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6"><div><Bar className="h-12 w-60 sm:h-[72px]" /><Bar className="mt-4 h-7 w-96 max-w-full" /></div><Pil h="h-11" w="w-44" /></div>
      <div className="flex gap-6 border-b border-line py-3"><Bar className="h-5 w-20" /><Bar className="h-5 w-36" /><Bar className="h-5 w-28" /></div>
      <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div>{[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 border-b border-line py-5 md:grid-cols-[auto_minmax(0,1fr)_8rem_10rem_auto]">
            <Block className="h-16 w-14 rounded" /><div><Bar className="h-7 w-3/4" /><Bar className="mt-2 h-4 w-1/2" /></div><Block className="h-6 w-24 rounded-full max-md:hidden" /><Bar className="h-4 w-32 max-md:hidden" /><Pil w="w-16" />
          </div>))}</div>
        <div className="pt-6"><Bar className="h-7 w-36" /><Bar className="mt-3 h-4 w-full" /><Bar className="mt-2 h-4 w-4/5" /><Bar className="mt-6 h-4 w-full" /></div>
      </div>
    </Shell>
  );
}
