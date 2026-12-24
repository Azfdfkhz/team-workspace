import { Bar, Block, Box, Card, Pil, Shell } from '@/components/Skeleton';

export default function Loading() {
  return (
    <Shell>
      <Bar className="h-4 w-40" /><Bar className="mb-4 mt-2 h-10 w-60" />
      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3"><Pil h="h-10" w="w-36" /><Pil h="h-10" w="w-48" /><Pil h="h-9" w="w-32" /><div className="ml-auto flex gap-2"><Pil w="w-20" /><Pil w="w-28" /><Pil w="w-24" /></div></div>
        <div className="relative h-[70vh] overflow-hidden bg-canvas">{[[40, 40], [320, 40], [320, 164], [600, 164]].map(([left, top]) => <Box key={`${left}-${top}`} className="absolute" style={{ left, top }}><Block className="h-[84px] w-[220px] rounded-xl" /></Box>)}<Pil h="h-11" w="w-56 absolute bottom-4 left-4" /></div>
      </Card>
    </Shell>
  );
}
