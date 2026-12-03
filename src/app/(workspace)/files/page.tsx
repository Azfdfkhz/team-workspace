import { redirect } from 'next/navigation';
// Halaman "Files" sudah menjadi "Dokumen" (folder file ada di dalamnya). Alamat lama tetap berfungsi.
export default function Files() { redirect('/documents'); }
