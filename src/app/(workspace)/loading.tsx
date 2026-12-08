import { Bar, Block, Panel, Shell } from '@/components/Skeleton';

// Cadangan untuk halaman yang tidak punya kerangka sendiri: judul + kartu ringkasan + satu kartu isi.
export default function Loading() {
  return (
    <Shell>
      <Panel className="sm:px-8"><Bar className="h-7 w-48" /><Bar className="mt-3 h-3.5 w-72 max-w-full" /></Panel>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Block key={i} className="h-24 rounded-3xl" />)}</div>
      <Block className="mt-4 h-64 rounded-3xl" />
    </Shell>
  );
}
