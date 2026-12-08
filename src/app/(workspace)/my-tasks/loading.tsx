import { Bar, BarisTugas, Block, Box, Pil, Shell } from '@/components/Skeleton';

// Meniru Tugas Saya: SATU kartu besar (rounded-3xl, p-8) berisi judul + chip, 4 kotak ringkas, label bagian, lalu baris tugas.
export default function Loading() {
  return (
    <Shell>
      <Box className="rounded-3xl bg-surface p-5 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Bar className="h-7 w-36" /><Bar className="mt-1.5 h-3 w-24" /></div>
          <div className="flex flex-wrap gap-2.5"><Pil w="w-24" /><Pil w="w-20" /><Pil w="w-24" /><Pil w="w-20" /></div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Box key={i} className="rounded-2xl bg-sunken px-4 py-3"><Block className="h-6 w-8 rounded-md" /><Bar className="mt-1.5 h-3 w-20" /></Box>)}
        </div>
        <div className="mt-7"><Bar className="mb-[17px] h-[11px] w-28" />{[0, 1, 2, 3].map((i) => <BarisTugas key={i} />)}</div>
        <div className="mt-6"><Bar className="mb-[17px] h-[11px] w-24" />{[0, 1].map((i) => <BarisTugas key={i} />)}</div>
      </Box>
    </Shell>
  );
}
