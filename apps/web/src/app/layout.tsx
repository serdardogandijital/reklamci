import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'reklamci.ai — Instagram, Meta reklam ve Trendyol tek panelde',
  description:
    'E-ticaret girişimcileri için AI destekli panel: Instagram, Meta reklam ve Trendyol yönetimi tek yerde.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
