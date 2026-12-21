import { initials } from '@/lib/activity';

const UKURAN = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' } as const;

/** Hitungan sisa di akhir tumpukan avatar (+3). Netral, bukan Sage. */
export function AvatarMore({ n, size = 'sm', className = '' }: { n: number; size?: keyof typeof UKURAN; className?: string }) {
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-sunken font-semibold text-muted ${UKURAN[size]} ${className}`}>+{n}</span>;
}

/** Lingkaran inisial (RM, DM, …) pada Sage lembut. Warna mengikuti token tema, jadi ikut berubah di mode gelap. */
export default function Avatar({ name, size = 'md', className = '' }: { name?: string | null; size?: keyof typeof UKURAN; className?: string }) {
  return (
    <span aria-hidden title={name ?? undefined}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-peach font-semibold text-peach-ink ${UKURAN[size]} ${className}`}>
      {initials(name)}
    </span>
  );
}