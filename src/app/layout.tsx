import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { z } from 'zod';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
  display: 'swap',
});

// Read directly (not via lib/env) so the root layout never needs DB settings at build time.
const metadataBase = new URL(
  z.string().url().default('http://localhost:3000').parse(process.env.APP_URL),
);

export const metadata: Metadata = {
  metadataBase,
  title: {
    default: 'Holbo — Аялахдаа үргэлж холбоотой',
    template: '%s | Holbo',
  },
  description:
    'Монгол аялагчдад зориулсан аяллын eSIM. Хятад, Өмнөд Солонгос руу аялахдаа QR кодоор шууд интернеттэй болоорой. QPay-ээр төлнө.',
  applicationName: 'Holbo',
  openGraph: {
    siteName: 'Holbo',
    locale: 'mn_MN',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#173b33',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="mn" className={inter.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
