import Link from 'next/link';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    title: 'Хуудас олдсонгүй',
    home: 'Нүүр хуудас',
  },
  en: {
    title: 'Page not found',
    home: 'Home',
  },
});

export default async function RootNotFound() {
  const t = messages[await getLocale()];
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{t.title}</h1>
      <Link href="/" className="btn-primary mt-6">
        {t.home}
      </Link>
    </main>
  );
}
