'use client';
// Baris "Folder Drive: <project> › <tugas>" + tombol "Buka" di bawah form kirim hasil.
// Membuka folder tugas yang tepat di tab baru (untuk file sangat besar / satu folder penuh), dan bila kolom
// Link (id="link") masih kosong, mengisinya dengan alamat folder itu supaya folder ikut tercatat saat dikirim.
import { useState } from 'react';
import Icon from '@/components/Icon';

export default function DriveFolderLink({ taskId, label }: { taskId: string; label?: string }) {
  const [terisi, setTerisi] = useState(false);
  const href = `/api/drive/folder/${taskId}`;

  function saatDibuka() {
    const kolom = document.getElementById('link') as HTMLInputElement | null;
    if (kolom && !kolom.value.trim()) {
      kolom.value = `${window.location.origin}${href}`;
      setTerisi(true);
    }
  }

  return (
    <div className="rounded-xl bg-sunken px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-xs leading-5 text-muted"><Icon name="folder" className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate" title={label ?? 'folder tugas ini'}>{label ?? 'Folder tugas ini'}</span></p>
        <a className="btn btn-sm shrink-0" href={href} target="_blank" rel="noopener noreferrer" onClick={saatDibuka}>Buka folder<Icon name="external" className="h-3.5 w-3.5" /></a>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-faint">File sangat besar atau satu folder penuh? Seret langsung ke folder ini di Google Drive.</p>
      {terisi && <p className="mt-1.5 text-xs leading-5 text-ok" role="status">Kolom link sudah terisi alamat folder ini. Setelah selesai di Drive, kembali ke sini dan kirim.</p>}
    </div>
  );
}
