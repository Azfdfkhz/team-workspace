import './globals.css';
import type { Metadata } from 'next';
import { cacheScript } from '@/lib/theme/boot';

export const metadata: Metadata = { title: 'Team Workspace' };

// Skrip awal (lib/theme/boot.ts) jalan SEBELUM halaman digambar: memasang tema dari cache browser supaya tidak berkedip.
// Untuk akun yang masuk, pilihan dari database dipasang lagi oleh ThemeBoot di layout workspace (database = sumber utama).

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: atribut data-theme ditambah oleh skrip di atas,
    // jadi React tidak perlu mengeluh bahwa HTML-nya "berbeda" dari server.
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: cacheScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}