import { Bar, Block, Box, Pil, Shell } from '@/components/Skeleton';

// Meniru Semua Tugas: kartu judul (rounded-3xl, shadow) + chip + baris project + papan kolom (kolom sunken, kartu putih 16px).
export default function Loading() {
  return (
    <Shell>
      <Box className="rounded-3xl bg-surface p-5 border border-line sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Bar className="h-7 w-40" /><Bar className="mt-1.5 h-3 w-16" /></div>
          <div className="flex flex-wrap items-center gap-2"><Pil w="w-28" /><Pil w="w-32" /><Pil w="w-32" /><Pil w="w-28" /><Pil w="w-20" /></div>
        </div>
        <div className="mt-4 flex items-center gap-2 overflow-hidden border-t border-line/70 pt-4"><Bar className="h-4 w-12 shrink-0" /><Pil w="w-20" /><Pil w="w-28" /><Pil w="w-32" /><Pil w="w-24" /></div>
      </Box>
      <div className="mt-4 flex items-start gap-3 overflow-hidden pb-2">
        {[3, 2, 2, 1, 2].map((n, c) => (
          <div key={c} className="min-w-[170px] flex-1 basis-0 rounded-3xl bg-sunken p-3">
            <div className="mb-3 flex items-center justify-between px-1.5 pt-1"><Block className="h-6 w-24 rounded-full" /><Bar className="h-3.5 w-3" /></div>
            <div className="space-y-3">{Array.from({ length: n }).map((_, i) => (
              <Box key={i} className="rounded-2xl bg-surface p-3.5 border border-line">
                <Block className="h-[22px] w-28 rounded-full" />
                <Bar className="mt-2 h-3.5 w-full" /><Bar className="mt-1.5 h-3.5 w-2/3" />
                <Bar className="mt-1.5 h-3 w-16" />
                <div className="mt-3 flex -space-x-2"><Block className="h-6 w-6 rounded-full ring-2 ring-surface" /><Block className="h-6 w-6 rounded-full ring-2 ring-surface" /></div>
              </Box>))}</div>
          </div>))}
      </div>
    </Shell>
  );
}
