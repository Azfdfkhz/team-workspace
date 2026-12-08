import { Bar, Block, Box, Card, Shell } from '@/components/Skeleton';

const GRAD_UTAMA = { background: 'linear-gradient(135deg, rgb(var(--art-1)), rgb(var(--art-2)))' };
const GRAD_KARTU = { background: 'linear-gradient(160deg, rgb(var(--art-1)), rgb(var(--art-2)))' };

// Meniru Dashboard: hero 32px + Up next, timer (28px, shadow) + fokus, 4 ringkasan, daftar tugas 28px; kolom kanan 340px.
export default function Loading() {
  return (
    <Shell>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Box className="relative overflow-hidden rounded-[32px] p-6 md:p-9" style={GRAD_UTAMA}>
            <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
              <div><Bar className="h-9 w-4/5 max-w-md md:h-10" /><Bar className="mt-4 h-5 w-3/5 max-w-sm" /><Bar className="mt-2 h-5 w-2/5 max-w-xs" /></div>
              <Box className="rounded-[24px] bg-surface p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between"><Bar className="h-6 w-20" /><Bar className="h-4 w-16" /></div>
                <div className="space-y-3">{[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3"><Block className="w-1 shrink-0 rounded-full" /><div className="min-w-0 flex-1"><Bar className="h-5 w-4/5" /><Bar className="mt-1.5 h-4 w-1/3" /></div></div>))}</div>
              </Box>
            </div>
            <div className="h-16 lg:h-24" />
          </Box>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <Box className="rounded-[28px] bg-surface p-6 shadow-card md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
                <div className="min-w-0"><Block className="h-6 w-28 rounded-full" /><Bar className="mt-3 h-8 w-64 max-w-full" /><Bar className="mt-2 h-4 w-24" /></div>
                <div className="flex flex-col items-end"><Bar className="h-14 w-52 md:h-16" /><Bar className="mt-2 h-3 w-40" /></div>
              </div>
              <Block className="mt-6 h-11 w-36 rounded-xl" />
            </Box>
            <Box className="rounded-[28px] bg-surface p-6 shadow-card">
              <Bar className="h-4 w-28" /><Bar className="mt-2 h-10 w-24" /><Bar className="mt-3 h-4 w-40" />
              <div className="mt-5 flex h-14 items-end justify-between gap-2">{['h-7', 'h-11', 'h-5', 'h-14', 'h-9'].map((h) => <Block key={h} className={`${h} w-full rounded-xl`} />)}</div>
            </Box>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} className="flex items-center gap-3 rounded-3xl bg-surface p-4">
                <Block className="h-12 w-12 shrink-0 rounded-2xl" /><div><Bar className="h-8 w-10" /><Bar className="mt-1.5 h-4 w-20" /></div>
              </Box>))}
          </div>

          <Box className="rounded-[28px] bg-surface p-5 md:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <Bar className="h-8 w-52" />
              <div className="flex flex-wrap gap-2">{[0, 1, 2, 3].map((i) => <Block key={i} className="h-9 w-24 rounded-full" />)}</div>
            </div>
            <div className="divide-y divide-line">{[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex flex-wrap items-center gap-3 py-4">
                <Block className="h-7 w-7 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 basis-48"><Bar className="h-6 w-3/5" /><Bar className="mt-1 h-4 w-2/5" /></div>
                <Block className="h-7 w-24 rounded-full" /><Block className="h-10 w-20 rounded-2xl" />
              </div>))}</div>
          </Box>
        </div>

        <div className="min-w-0 space-y-6">
          <Card className="!rounded-[28px] !p-6">
            <div className="mb-4 flex items-center justify-between"><Block className="h-9 w-9 rounded-full" /><div className="flex flex-col items-center"><Bar className="h-6 w-36" /><Bar className="mt-1.5 h-4 w-32" /></div><Block className="h-9 w-9 rounded-full" /></div>
            <div className="grid grid-cols-7 text-center">{Array.from({ length: 7 }).map((_, i) => <div key={i} className="flex justify-center py-2"><Bar className="h-5 w-8" /></div>)}</div>
            <div className="grid grid-cols-7 gap-y-1">{Array.from({ length: 35 }).map((_, i) => <div key={i} className="flex flex-col items-center py-1"><Block className="h-10 w-10 rounded-full" /><span className="mt-0.5 h-1.5" /></div>)}</div>
          </Card>
          <Box className="relative overflow-hidden rounded-[28px] p-6" style={GRAD_KARTU}>
            <div className="min-h-[200px]"><Bar className="h-5 w-32" /><Bar className="mt-2 h-9 w-48" /><Bar className="mt-2 h-4 w-56 max-w-full" /><Block className="mt-4 h-10 w-36 rounded-2xl" /></div>
          </Box>
          <Box className="min-w-0 overflow-hidden rounded-[28px] bg-surface p-6">
            <div className="mb-3 flex items-center justify-between"><Bar className="h-7 w-36" /><Bar className="h-4 w-20" /></div>
            <div className="space-y-4">{[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-start gap-3"><Block className="h-11 w-11 shrink-0 rounded-full" /><div className="min-w-0 flex-1"><Bar className="h-4 w-full" /><Bar className="mt-1.5 h-4 w-3/4" /><Bar className="mt-1.5 h-3.5 w-1/3" /></div></div>))}</div>
          </Box>
        </div>
      </div>
    </Shell>
  );
}
