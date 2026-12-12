import Link from 'next/link';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    title: 'Хуудас олдсонгүй',
    text: 'Холбоос буруу эсвэл хугацаа нь дууссан байж магадгүй. Захиалгаа хайж байгаа бол “Миний eSIM” хэсгийг ашиглаарай.',
    home: 'Нүүр хуудас',
    myEsim: 'Миний eSIM',
  },
  en: {
    title: 'Page not found',
    text: 'The link may be wrong or may have expired. If you are looking for your order, use “My eSIM”.',
    home: 'Home',
    myEsim: 'My eSIM',
  },
});

export default async function NotFound() {
  const t = messages[await getLocale()];
  return (
    <section className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{t.title}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        {t.text}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/" className="btn-primary">
          {t.home}
        </Link>
        <Link href="/my-esim" className="btn-secondary">
          {t.myEsim}
        </Link>
      </div>
    </section>
  );
}
