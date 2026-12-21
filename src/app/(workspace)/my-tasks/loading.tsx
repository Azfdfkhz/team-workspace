import { Bar, BarisTugas, Block, Box, Pil, Shell } from '@/components/Skeleton';

// Meniru Tugas Saya: SATU kartu besar (rounded-3xl, p-8) berisi judul + chip, 4 kotak ringkas, label bagian, lalu baris tugas.
export default function Loading() {
  return (
    <Shell>
      <Box className="rounded-3xl bg-surface p-5 border border-line sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Bar className="h-8 w-36" /><Bar className="mt-1 h-[22px] w-28" /></div>
          <div className="flex flex-wrap gap-2"><Pil h="h-9" w="w-24" /><Pil h="h-9" w="w-20" /><Pil h="h-9" w="w-24" /><Pil h="h-9" w="w-20" /></div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Box key={i} className="rounded-2xl bg-sunken px-4 py-3.5"><Block className="h-8 w-8 rounded-md" /><Bar className="mt-1 h-4 w-20" /></Box>)}
        </div>
        <div className="mt-8"><Bar className="mb-2 h-4 w-28" />{[0, 1, 2, 3].map((i) => <BarisTugas key={i} />)}</div>
        <div className="mt-9"><Bar className="mb-2 h-4 w-24" />{[0, 1].map((i) => <BarisTugas key={i} />)}</div>
      </Box>
    </Shell>
  );
}
