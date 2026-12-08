import Icon from '@/components/Icon';

const BOX = 'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors';
const TICK = 'h-3.5 w-3.5 [stroke-width:3]';

/** Kotak centang berupa gambar SVG (bukan karakter ✓ yang di sebagian perangkat tampil seperti emoji). */
export default function CheckMark({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`${BOX} ${on ? 'border-primary-deep bg-primary-deep text-on-primary' : 'border-line-strong text-transparent'}`}>
      <Icon name="check" className={TICK} />
    </span>
  );
}

/** Versi untuk <input type="checkbox" className="peer sr-only" />: taruh tepat setelah input-nya. */
export function PeerCheck() {
  return (
    <span aria-hidden className={`${BOX} border-line-strong text-transparent peer-checked:border-primary-deep peer-checked:bg-primary-deep peer-checked:text-on-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary`}>
      <Icon name="check" className={TICK} />
    </span>
  );
}
