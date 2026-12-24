import { Bar, Block, Box, Shell } from '@/components/Skeleton';

// Meniru Beranda: sapaan, lalu kisi 12 kolom (5+7, 4+4+4, 7+5).
const KARTU = 'rounded-2xl border border-line bg-surface p-5';
const Baris = ({ n }: { n: number }) => <div className="divide-y divide-line">{Array.from({ length: n }).map((_, i) => <div key={i} className="flex items-center gap-3 py-3"><Block className="h-5 w-5 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-4 w-3/4" /><Bar className="mt-1.5 h-3 w-1/3" /></div></div>)}</div>;
const Judul = () => <Bar className="mb-3 h-5 w-36" />;

export default function Loading() {
  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4"><div><Bar className="h-4 w-36" /><Bar className="mt-3 h-10 w-80 max-w-full" /></div><Bar className="h-4 w-72 max-w-full" /></div>
        <div className="grid gap-4 lg:grid-cols-12">
          <Box className="flex min-h-[320px] flex-col justify-between rounded-2xl border border-line bg-surface p-6 lg:col-span-5">
            <div><Block className="h-6 w-32 rounded-full" /><Bar className="mt-4 h-7 w-4/5" /><Bar className="mt-2 h-4 w-1/2" /></div>
            <div className="flex items-end justify-between gap-4"><Bar className="h-12 w-48" /><Block className="h-14 w-14 rounded-full" /></div>
          </Box>
          <Box className={`${KARTU} lg:col-span-7`}><Judul /><Baris n={4} /></Box>
          <Box className={`${KARTU} lg:col-span-4`}><Judul /><Bar className="h-8 w-24" /><div className="mt-5 flex h-24 items-end gap-2">{['h-1/2', 'h-3/4', 'h-full', 'h-2/3', 'h-1/3', 'h-1/4', 'h-1/4'].map((h, i) => <Block key={i} className={`flex-1 rounded-t ${h}`} />)}</div></Box>
          <Box className={`${KARTU} lg:col-span-4`}><Judul />{[0, 1, 2].map((i) => <div key={i} className="py-3"><Bar className="h-4 w-2/3" /><Block className="mt-2 h-1.5 rounded-full" /><Bar className="mt-2 h-3 w-1/3" /></div>)}</Box>
          <Box className={`${KARTU} lg:col-span-4`}><Judul /><Baris n={3} /></Box>
          <Box className={`${KARTU} lg:col-span-7`}><Judul /><div className="grid grid-cols-7 gap-1.5">{[0, 1, 2, 3, 4, 5, 6].map((i) => <Block key={i} className="h-14 rounded-xl" />)}</div><div className="mt-4"><Baris n={3} /></div></Box>
          <Box className={`${KARTU} lg:col-span-5`}><Judul /><Baris n={4} /></Box>
        </div>
      </div>
    </Shell>
  );
}
