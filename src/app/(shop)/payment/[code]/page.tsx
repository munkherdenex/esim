import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PaymentStatus } from '@/components/payment-status';
import { SupportLine } from '@/components/shop-footer';
import { countryCopy, formatDataGb, getCountryByCode } from '@/lib/catalog';
import { isMockPaymentAllowed } from '@/lib/env';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { findOrderByAccessToken } from '@/server/orders/access';

export const dynamic = 'force-dynamic';

const messages = defineMessages({
  mn: {
    metaTitle: 'Төлбөр',
    home: '← Нүүр хуудас',
    eyebrow: 'QPAY ТӨЛБӨР',
    topupTitle: 'Дата цэнэглэлт',
    orderTitle: 'Захиалгын төлбөр',
    days: (days: number) => `${days} хоног`,
    keepLink: 'Энэ хуудасны холбоосыг хадгалаарай — eSIM-ээ дахин харахад хэрэгтэй.',
  },
  en: {
    metaTitle: 'Payment',
    home: '← Home',
    eyebrow: 'QPAY PAYMENT',
    topupTitle: 'Data top-up',
    orderTitle: 'Order payment',
    days: (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`,
    keepLink: "Save this page's link — you'll need it to view your eSIM again.",
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

export default async function PaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ code }, { t: accessToken }] = await Promise.all([params, searchParams]);
  const order = await findOrderByAccessToken(code, accessToken);
  if (!order || !accessToken) notFound();
  const locale = await getLocale();
  const t = messages[locale];

  const country = getCountryByCode(order.countryCode);
  const query = `t=${encodeURIComponent(accessToken)}`;
  const orderUrl = `/order/${encodeURIComponent(order.publicCode)}?${query}`;
  const restartUrl =
    order.kind === 'TOPUP'
      ? `/my-esim/${encodeURIComponent(order.publicCode)}?${query}`
      : `/${country?.slug ?? ''}`;

  return (
    <section className="mx-auto max-w-xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <Link href="/" className="back-link">
        {t.home}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em]">
          {order.kind === 'TOPUP' ? t.topupTitle : t.orderTitle}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {country ? countryCopy(country, locale).name : order.countryCode} · {formatDataGb(order.dataGb)} · {t.days(order.validityDays)}
        </p>
      </div>
      <div className="mt-6 rounded-[26px] border border-line bg-white p-5 shadow-[0_18px_55px_-42px_rgba(22,52,43,0.4)] sm:p-7">
        <PaymentStatus
          publicCode={order.publicCode}
          accessToken={accessToken}
          kind={order.kind}
          initialStatus={order.status}
          priceMnt={order.priceMnt}
          expiresAt={order.expiresAt?.toISOString() ?? null}
          qrImage={order.qpayQrImage}
          shortUrl={order.qpayShortUrl}
          urls={order.qpayUrls ?? []}
          isMock={isMockPaymentAllowed}
          orderUrl={orderUrl}
          restartUrl={restartUrl}
        />
      </div>
      <p className="mt-5 text-center text-xs leading-5 text-faint">
        {t.keepLink}
      </p>
      <SupportLine className="mt-2 text-center" />
    </section>
  );
}
