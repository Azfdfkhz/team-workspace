import { Bar, Block, Card, Shell } from '@/components/Skeleton';

// Meniru Buat tugas: tautan kembali + judul, lalu kolom kiri (Detail, Checklist) dan kolom kanan 380px (Pengaturan, PIC), semua `.card`.
export default function Loading() {
  return (
    <Shell>
      <div className="mb-6"><Bar className="h-4 w-24" /><Bar className="mt-2 h-9 w-40" /><Bar className="mt-2 h-5 w-96 max-w-full" /></div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <Card className="min-w-0 space-y-5"><Bar className="h-5 w-28" /><div><Bar className="mb-2 h-3 w-16" /><Block className="h-10 rounded-xl" /></div><div><Bar className="mb-2 h-3 w-24" /><Block className="h-28 rounded-xl" /></div></Card>
          <Card className="min-w-0 space-y-3"><Bar className="h-5 w-20" /><Block className="h-10 rounded-xl" /><Block className="h-10 rounded-xl" /><Block className="h-9 w-36 rounded-full" /></Card>
          <Card className="min-w-0 space-y-3"><Bar className="h-5 w-44" /><Bar className="h-4 w-full" /></Card>
        </div>
        <div className="min-w-0 space-y-4">
          <Card className="min-w-0 space-y-5"><Bar className="h-5 w-24" /><Block className="h-10 rounded-xl" /><Block className="h-10 rounded-xl" /><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /></div></Card>
          <Card className="min-w-0 space-y-3"><Bar className="h-5 w-16" />{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3 rounded-xl border border-line p-3"><Block className="h-5 w-5 rounded-md" /><Block className="h-9 w-9 rounded-full" /><Bar className="h-4 w-32" /></div>)}</Card>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5"><Block className="h-10 w-20 rounded-xl" /><Block className="h-10 w-36 rounded-xl" /></div>
    </Shell>
  );
}
