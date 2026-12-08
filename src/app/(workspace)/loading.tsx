import { Block, KepalaHalaman, Card, Shell } from '@/components/Skeleton';

// Cadangan untuk halaman tanpa kerangka sendiri: kepala halaman standar + kartu isi.
export default function Loading() {
  return (
    <Shell>
      <KepalaHalaman />
      <Card className="space-y-3"><Block className="h-6 w-1/3 rounded-md" /><Block className="h-40 rounded-2xl" /></Card>
    </Shell>
  );
}
