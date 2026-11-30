'use client';
// Tombol "Buka folder tugas di Google Drive": untuk file yang sangat besar atau satu folder penuh.
// Membuka folder tugas yang tepat di tab baru, dan (bila kolom Link masih kosong) mengisinya dengan
// alamat folder itu supaya folder ikut tercatat saat Submit.
import { useState } from 'react';

export default function DriveFolderLink({ taskId }: { taskId: string }) {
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
    <div className="rounded-xl border border-dashed border-line-strong p-3 text-sm">
      <p className="text-muted">
        File sangat besar atau satu folder penuh? Seret langsung ke folder tugas ini di Google Drive.
      </p>
      <a className="btn btn-sm mt-2" href={href} target="_blank" rel="noopener noreferrer" onClick={saatDibuka}>
        Buka folder tugas di Google Drive ↗
      </a>
      {terisi && (
        <p className="mt-2 text-xs text-ok" role="status">
          Kolom Link di bawah sudah terisi alamat folder ini. Setelah selesai menyeret file di Drive, kembali ke sini dan tekan Submit.
        </p>
      )}
    </div>
  );
}