import { Bar, Block, Panel, Pil, Shell } from '@/components/Skeleton';

// Kerangka Semua Tugas: kartu judul + chip + papan kolom.
export default function Loading() {
  return (
    <Shell>
      <Panel className="sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><Bar className="h-7 w-40" /><Bar className="mt-2.5 h-3 w-16" /></div>
          <div className="flex flex-wrap gap-2"><Pil w="w-28" /><Pil w="w-32" /><Pil w="w-32" /><Pil w="w-28" /></div>
        </div>
        <div className="mt-4 flex gap-2 border-t border-line/70 pt-4"><Bar className="h-4 w-12 self-center" /><Pil /><Pil w="w-24" /><Pil w="w-28" /></div>
      </Panel>
      <div className="mt-4 flex items-start gap-3 overflow-hidden pb-2">
        {[3, 2, 2, 1, 2].map((n, c) => (
          <div key={c} className="min-w-[170px] flex-1 basis-0 rounded-3xl bg-sunken p-3">
            <div className="mb-3 flex items-center justify-between px-1.5 pt-1"><Block className="h-6 w-20 rounded-full" /><Bar className="h-3 w-4" /></div>
            <div className="space-y-3">{Array.from({ length: n }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-surface p-3.5 shadow-card"><Block className="h-5 w-24 rounded-full" /><Bar className="mt-3 h-3.5 w-full" /><Bar className="mt-2 h-3.5 w-2/3" /><Bar className="mt-3 h-3 w-16" />
                <div className="mt-3 flex -space-x-2"><Block className="h-6 w-6 rounded-full ring-2 ring-surface" /><Block className="h-6 w-6 rounded-full ring-2 ring-surface" /></div></div>))}</div>
          </div>))}
      </div>
    </Shell>
  );
}
