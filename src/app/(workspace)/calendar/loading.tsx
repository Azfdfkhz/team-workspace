import { Bar, Block, Box, Pil, Shell } from '@/components/Skeleton';

// Meniru Kalender: kartu kisi bulan + panel agenda 384px (sticky di desktop).
export default function Loading() {
  return (
    <Shell>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_384px]">
        <Box className="min-w-0 rounded-3xl bg-surface p-5 border border-line sm:p-6">
          <div className="mb-5 flex flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-1"><Bar className="mr-1 h-[26px] w-44" /><Block className="h-8 w-8 rounded-full" /><Block className="h-8 w-8 rounded-full" /></div>
            <div className="flex shrink-0 gap-1.5"><Pil w="w-16" /><Pil w="w-16" /><Pil w="w-16" /></div>
          </div>
          <div className="mb-2 grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }).map((_, i) => <Bar key={i} className="mx-auto h-3 w-8" />)}</div>
          <div className="grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }).map((_, i) => <Block key={i} className="h-24 rounded-xl" />)}</div>
        </Box>
        <Box className="rounded-3xl bg-surface p-5 border border-line sm:p-6 lg:self-start">
          <Bar className="h-7 w-44" /><Bar className="mt-0.5 h-3 w-60 max-w-full" />
          <div className="mt-3">{[0, 1, 2].map((i) => (
            <div key={i} className="border-t border-line/70 py-4 first:border-t-0">
              <div className="flex items-start gap-3"><Block className="mt-0.5 h-5 w-5 shrink-0 rounded-full" /><Bar className="h-5 flex-1" /><Block className="h-6 w-20 rounded-full" /></div>
              <div className="mt-1.5 space-y-1.5 pl-8"><Bar className="h-3 w-2/3" /></div>
              <div className="mt-3 flex justify-end"><Block className="h-7 w-16 rounded-xl" /></div>
            </div>))}</div>
          <Block className="mt-4 h-11 rounded-2xl" />
        </Box>
      </div>
      <Box className="card mt-6"><Bar className="h-7 w-64 max-w-full" /><Bar className="mt-2 h-4 w-96 max-w-full" />
        <div className="my-4 flex flex-wrap gap-2"><Block className="h-11 w-36 rounded-xl" /><Block className="h-11 w-44 rounded-xl" /><Block className="h-11 min-w-48 flex-1 rounded-xl" /><Pil h="h-11" w="w-24" /></div>
        <Bar className="h-10 w-full" /></Box>
    </Shell>
  );
}
