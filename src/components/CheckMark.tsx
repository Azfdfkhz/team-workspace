import Icon from '@/components/Icon';

const BOX = 'flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors';
const OFF = 'border-control bg-surface text-transparent';
const TICK = 'h-3.5 w-3.5 [stroke-width:3]';

/** Kotak centang berupa gambar SVG (bukan karakter ✓ yang di sebagian perangkat tampil seperti emoji).
 *  `on="mixed"` = sebagian (tanda minus). */
export default function CheckMark({ on }: { on: boolean | 'mixed' }) {
  const aktif = on === true || on === 'mixed';
  return (
    <span aria-hidden className={`${BOX} ${aktif ? 'border-primary-deep bg-primary-deep text-on-primary' : OFF}`}>
      {on === 'mixed'
        ? <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 12h12" /></svg>
        : <Icon name="check" className={TICK} />}
    </span>
  );
}

/** Versi untuk <input type="checkbox" className="peer sr-only" />: taruh tepat setelah input-nya. */
export function PeerCheck() {
  return (
    <span aria-hidden className={`${BOX} ${OFF} peer-checked:border-primary-deep peer-checked:bg-primary-deep peer-checked:text-on-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary`}>
      <Icon name="check" className={TICK} />
    </span>
  );
}
