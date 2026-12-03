import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Team Workspace' };

// Skrip kecil ini jalan SEBELUM halaman digambar. Ia membaca pilihan tema
// yang tersimpan di browser ("light" / "dark") dan memasangnya di <html>.
// Tanpa ini, halaman akan berkedip terang dulu baru berubah gelap.
// Jika tidak ada pilihan tersimpan, tema mengikuti pengaturan perangkat.
const skripTema = `try{var t=localStorage.getItem('tema');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}`;

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: atribut data-theme ditambah oleh skrip di atas,
    // jadi React tidak perlu mengeluh bahwa HTML-nya "berbeda" dari server.
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: skripTema }} />
      </head>
      <body>{children}</body>
    </html>
  );
}