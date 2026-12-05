'use client';
import { useState } from 'react';

export default function CopyLinkButton({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn rounded-full px-5"
      onClick={async () => {
        try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); }
        catch { window.prompt('Salin link ini:', url); }
      }}>
      <span role="status">{done ? 'Tersalin ✓' : 'Salin link'}</span>
    </button>
  );
}
