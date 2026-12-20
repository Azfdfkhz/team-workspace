import './globals.css';
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import { cacheScript } from '@/lib/theme/boot';

// Font Poppins. next/font mengunduhnya saat build lalu menyajikannya dari server sendiri.
// Poppins tidak punya font "variabel", jadi bobot yang dipakai harus disebutkan satu per satu.
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = { title: 'Team Workspace' };

// Skrip awal (lib/theme/boot.ts) jalan SEBELUM halaman digambar: memasang tema dari cache browser supaya tidak berkedip.
// Untuk akun yang masuk, pilihan dari database dipasang lagi oleh ThemeBoot di layout workspace (database = sumber utama).

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: atribut data-theme ditambah oleh skrip di atas,
    // jadi React tidak perlu mengeluh bahwa HTML-nya "berbeda" dari server.
    <html lang="id" className={poppins.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: cacheScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}