import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { z } from 'zod';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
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

const siteMessages = defineMessages({
  mn: {
    title: 'Holbo — Аялахдаа үргэлж холбоотой',
    description:
      'Монгол аялагчдад зориулсан аяллын eSIM. Хятад, Өмнөд Солонгос руу аялахдаа QR кодоор шууд интернеттэй болоорой. QPay-ээр төлнө.',
    ogLocale: 'mn_MN',
  },
  en: {
    title: 'Holbo — Stay connected wherever you travel',
    description:
      'Travel eSIMs for Mongolian travellers. Get online in China and South Korea with a QR code. Pay with QPay.',
    ogLocale: 'en_US',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = siteMessages[await getLocale()];
  return {
    metadataBase,
    title: { default: t.title, template: '%s | Holbo' },
    description: t.description,
    applicationName: 'Holbo',
    openGraph: { siteName: 'Holbo', locale: t.ogLocale, type: 'website' },
  };
}

export const viewport: Viewport = {
  themeColor: '#173b33',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={inter.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
