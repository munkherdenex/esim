import type { Metadata } from 'next';
import { MyEsimLookupForm } from '@/components/my-esim-lookup-form';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    metaTitle: 'Миний eSIM — дата үлдэгдэл, цэнэглэх',
    metaDescription: 'Захиалгын дугаар, утасны дугаараа оруулаад eSIM-ийнхээ дата үлдэгдлийг шалгаж, нэмэлт дата цэнэглээрэй.',
    eyebrow: 'МИНИЙ ESIM',
    heading: 'Дата үлдэгдэл, цэнэглэх',
    intro:
      'Захиалгын дугаар (имэйл болон төлбөрийн хуудсанд байгаа) болон захиалахдаа оруулсан утасны дугаараа оруулна уу.',
    expired: 'Хандах хугацаа дууссан байна. Дахин нэвтэрнэ үү.',
  },
  en: {
    metaTitle: 'My eSIM — data balance & top-up',
    metaDescription: 'Enter your order number and phone number to check your eSIM data balance and top up with extra data.',
    eyebrow: 'MY ESIM',
    heading: 'Data balance & top-up',
    intro:
      'Enter your order number (shown in your email and on the payment page) and the phone number you used when ordering.',
    expired: 'Your session has expired. Please look up your order again.',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { canonical: '/my-esim' },
  };
}

export default async function MyEsimLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; expired?: string }>;
}) {
  const [{ code, expired }, locale] = await Promise.all([searchParams, getLocale()]);
  const t = messages[locale];
  return (
    <section className="mx-auto max-w-md px-4 pb-16 pt-8 sm:pt-14">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em]">{t.heading}</h1>
      <p className="mt-3 text-sm leading-6 text-muted">{t.intro}</p>
      {expired && (
        <p className="mt-4 rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">{t.expired}</p>
      )}
      <div className="card mt-6 p-5 sm:p-6">
        <MyEsimLookupForm initialCode={typeof code === 'string' ? code.slice(0, 20) : ''} />
      </div>
    </section>
  );
}
