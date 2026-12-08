'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';

export default function CopyLinkButton({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn rounded-full px-5"
      onClick={async () => {
        try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); }
        catch { window.prompt('Salin link ini:', url); }
      }}>
      <span role="status" className="inline-flex items-center gap-1.5">{done ? <><Icon name="check" className="h-4 w-4 [stroke-width:3]" />Tersalin</> : 'Salin link'}</span>
    </button>
  );
}
