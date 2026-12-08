import { Bar, Block, BarisTugas, Panel, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Panel className="sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><Bar className="h-7 w-36" /><Bar className="mt-2.5 h-3 w-52" /></div><div className="flex gap-2.5"><Pil /><Pil /><Pil /><Pil /></div></div>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Block key={i} className="h-20 rounded-2xl" />)}</div>
      </Panel>
      <Panel className="mt-4 py-2 sm:px-8">{[0, 1, 2, 3, 4, 5].map((i) => <BarisTugas key={i} />)}</Panel>
    </Shell>
  );
}
