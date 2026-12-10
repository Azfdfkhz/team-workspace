'use client';
import { useEffect } from 'react';
import { ErrorState } from '@/components/ui';

/** Batas galat untuk semua halaman workspace: pesan jelas + tombol "Coba lagi" (sebelumnya layar galat bawaan Next). */
export default function WorkspaceError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <ErrorState onRetry={reset}>
      {error.digest ? `Kode kendala: ${error.digest}. ` : ''}Muat ulang halaman ini. Jika kendala berlanjut, hubungi Leader workspace Anda.
    </ErrorState>
  );
}
