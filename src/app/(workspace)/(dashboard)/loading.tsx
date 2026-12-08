import { Bar, Block, BarisTugas, Panel, Pil, Shell } from '@/components/Skeleton';

// Kerangka Dashboard: kolom utama (hero, timer, ringkasan, daftar) + kolom kanan 340px (kalender, perhatian, aktivitas).
export default function Loading() {
  return (
    <Shell>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <div className="rounded-[32px] bg-skeleton/40 p-6 md:p-9">
            <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
              <div><Bar className="h-9 w-3/4 max-w-sm" /><Bar className="mt-4 h-4 w-2/3 max-w-xs" /></div>
              <div className="space-y-4 rounded-[24px] bg-surface p-5 shadow-sm">
                <div className="flex justify-between"><Bar className="h-5 w-20" /><Bar className="h-4 w-16" /></div>
                {[0, 1].map((i) => <div key={i} className="flex gap-3"><Block className="w-1 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Bar className="h-4 w-4/5" /><Bar className="h-3 w-1/3" /></div></div>)}
              </div>
            </div>
            <div className="h-16 lg:h-24" />
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <Panel className="h-56"><Bar className="h-5 w-32" /><Block className="mx-auto mt-6 h-24 w-48 rounded-2xl" /></Panel>
            <Panel className="h-56"><Bar className="h-5 w-28" /><div className="mt-6 flex items-end gap-3">{[0, 1, 2, 3, 4].map((i) => <Block key={i} className="h-16 flex-1 rounded-lg" />)}</div></Panel>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center gap-3 rounded-3xl bg-surface p-4"><Block className="h-12 w-12 shrink-0 rounded-2xl" /><div className="space-y-2"><Bar className="h-7 w-10" /><Bar className="h-3 w-16" /></div></div>)}
          </div>
          <Panel className="md:p-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><Bar className="h-7 w-44" /><div className="flex gap-2"><Pil /><Pil /><Pil /></div></div>
            {[0, 1, 2, 3, 4].map((i) => <BarisTugas key={i} />)}
          </Panel>
        </div>
        <div className="min-w-0 space-y-6">
          <Panel className="h-72"><Bar className="h-5 w-32" /><Block className="mt-5 h-44 rounded-2xl" /></Panel>
          <Block className="h-52 rounded-[28px]" />
          <Panel>
            <Bar className="mb-4 h-6 w-32" />
            <div className="space-y-4">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex items-start gap-3"><Block className="h-11 w-11 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Bar className="h-4 w-full" /><Bar className="h-3 w-1/3" /></div></div>)}</div>
          </Panel>
        </div>
      </div>
    </Shell>
  );
}
