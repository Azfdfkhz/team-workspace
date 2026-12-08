import { Bar, Block, Panel, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <div className="mb-6"><Bar className="h-3.5 w-24" /><Bar className="mt-3 h-7 w-40" /><Bar className="mt-2.5 h-3.5 w-80 max-w-full" /></div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4"><Panel className="space-y-5"><Bar className="h-4 w-28" /><Block className="h-12 rounded-xl" /><Block className="h-36 rounded-xl" /></Panel><Panel className="space-y-3"><Bar className="h-4 w-20" /><Block className="h-10 rounded-xl" /><Block className="h-10 rounded-xl" /></Panel></div>
        <div className="space-y-4"><Panel className="space-y-5"><Bar className="h-4 w-24" /><div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((i) => <Block key={i} className="h-10 rounded-xl" />)}</div><Block className="h-11 rounded-xl" /><Block className="h-11 rounded-xl" /></Panel>
          <Panel className="space-y-3"><Bar className="h-4 w-12" />{[0, 1, 2].map((i) => <Block key={i} className="h-16 rounded-xl" />)}</Panel></div>
      </div>
    </Shell>
  );
}
