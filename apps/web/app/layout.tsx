import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AppHeader } from '../components/app-header';
import './globals.css';

export const metadata: Metadata = {
  title: 'Price Flyers',
  description: 'Análise pessoal de preços em folhetos de supermercados.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
