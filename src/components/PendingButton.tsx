'use client';
// Tombol kirim-form yang otomatis nonaktif selama form sedang diproses server.
// Tujuannya mencegah klik ganda (misalnya project/tugas terbuat dua kali).
import { useFormStatus } from 'react-dom';
import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string };

export default function PendingButton({ pendingText, children, disabled, className = '', ...rest }: Props) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={disabled || pending} aria-busy={pending} className={`${className} ${pending ? 'cursor-wait opacity-60' : ''}`}>
      {pending && pendingText ? pendingText : children}
    </button>
  );
}