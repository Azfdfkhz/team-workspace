import { Bar, Block, Card, KepalaHalaman, Pil, Shell } from '@/components/Skeleton';

// Meniru Dokumen: kepala halaman + tombol, chip tag, grid kartu 28px (min-h 200px), kartu info bawah.
export default function Loading() {
  return (
    <Shell>
      <KepalaHalaman aksi />
      <div className="mb-5 flex flex-wrap gap-2"><Pil w="w-24" /><Pil w="w-28" /><Pil w="w-24" /><Pil w="w-28" /></div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Card key={i} className="flex min-h-[200px] flex-col !rounded-[28px] !p-6">
            <div className="flex items-start gap-4"><Block className="h-14 w-14 shrink-0 rounded-2xl" /><div className="min-w-0 flex-1"><Bar className="h-[19px] w-4/5" /><Bar className="mt-2 h-[19px] w-3/5" /><Bar className="mt-2 h-4 w-24" /></div></div>
            <div className="mt-4 flex flex-wrap gap-2"><Block className="h-[26px] w-24 rounded-full" /></div>
            <Bar className="mt-auto h-4 w-44 !mt-auto" />
          </Card>))}
      </div>
      <Card className="mt-10 flex items-start gap-4 !rounded-[24px]"><Block className="h-11 w-11 shrink-0 rounded-full" /><div className="flex-1"><Bar className="h-5 w-64 max-w-full" /><Bar className="mt-2 h-4 w-full max-w-lg" /></div></Card>
    </Shell>
  );
}
