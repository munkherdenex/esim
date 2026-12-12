import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AutoRefresh } from '@/components/auto-refresh';
import { EsimActivationCode } from '@/components/esim-activation-code';
import { InstallSteps } from '@/components/install-steps';
import { validityStartText } from '@/components/package-card';
import { SupportLine } from '@/components/shop-footer';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { countryCopy, formatDataGb, getCountryByCode } from '@/lib/catalog';
import { env } from '@/lib/env';
import { customerStatusCopy, SETTLED_STATUSES } from '@/lib/order-status';
import { deliveredProfile, findOrderByAccessToken } from '@/server/orders/access';

export const dynamic = 'force-dynamic';

const messages = defineMessages({
  mn: {
    metaTitle: 'Миний eSIM',
    eyebrowTopup: 'ДАТА ЦЭНЭГЛЭЛТ',
    eyebrowEsim: 'МИНИЙ ESIM',
    days: (count: number) => `${count} хоног`,
    readyTitle: 'Таны eSIM бэлэн боллоо',
    readyDetail: 'Нислэгээс өмнө гэртээ, Wi-Fi-д холбогдсон үедээ суулгаарай.',
    mockNotice: 'Хөгжүүлэлтийн mock профайл: бодит сүлжээнд холбогдохгүй, суулгах боломжгүй.',
    qrTitle: 'Өөр төхөөрөмжөөс QR уншуулах',
    qrDetail: 'Энэ дэлгэцийг өөр утас, компьютер дээр нээгээд уншуулна.',
    qrAlt: 'Таны eSIM QR код',
    qrWarning: 'QR кодыг зөвхөн нэг удаа суулгана. Бусдад бүү дамжуулаарай.',
    chinaWarning:
      'Энэ багцаар Хятадад Google, Facebook, Instagram, WhatsApp ажиллахгүй байж болно. WeChat ашиглахыг зөвлөж байна.',
    manage: 'Дата үлдэгдэл шалгах, цэнэглэх',
    pay: 'Төлбөр төлөх',
    viewBalance: 'Дата үлдэгдэл харах',
  },
  en: {
    metaTitle: 'My eSIM',
    eyebrowTopup: 'DATA TOP-UP',
    eyebrowEsim: 'MY ESIM',
    days: (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`,
    readyTitle: 'Your eSIM is ready',
    readyDetail: 'Install it at home before your flight, while connected to Wi-Fi.',
    mockNotice: 'Development mock profile: it does not connect to a real network and cannot be installed.',
    qrTitle: 'Scan the QR code from another device',
    qrDetail: 'Open this screen on another phone or a computer and scan it.',
    qrAlt: 'Your eSIM QR code',
    qrWarning: 'The QR code can only be installed once. Do not share it with anyone.',
    chinaWarning:
      'With this package, Google, Facebook, Instagram and WhatsApp may not work in China. We recommend using WeChat.',
    manage: 'Check data balance & top up',
    pay: 'Pay now',
    viewBalance: 'View data balance',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    robots: { index: false, follow: false },
    // The URL carries the secret token; never leak it to third parties.
    referrer: 'no-referrer',
  };
}

function isSafeImageUrl(value: string): boolean {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ code }, { t: accessToken }, locale] = await Promise.all([params, searchParams, getLocale()]);
  const t = messages[locale];
  const order = await findOrderByAccessToken(code, accessToken);
  if (!order || !accessToken) notFound();

  const country = getCountryByCode(order.countryCode);
  const profile = deliveredProfile(order);
  const copy = customerStatusCopy(order.status, order.kind, locale);
  const tokenQuery = `t=${encodeURIComponent(accessToken)}`;
  const manageUrl = `/my-esim/${encodeURIComponent(order.publicCode)}?${tokenQuery}`;

  return (
    <section className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <AutoRefresh active={!SETTLED_STATUSES.includes(order.status)} />
      <div>
        <p className="eyebrow">{order.kind === 'TOPUP' ? t.eyebrowTopup : t.eyebrowEsim}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
          {country ? countryCopy(country, locale).name : order.countryCode} eSIM
        </h1>
        <p className="mt-2 text-sm text-muted">
          {formatDataGb(order.dataGb)} · {t.days(order.validityDays)} ·{' '}
          <span className="font-mono">{order.publicCode}</span>
        </p>
      </div>

      {profile ? (
        <div className="mt-7 space-y-5">
          <div className="rounded-2xl bg-mint p-4 text-sm text-mint-ink">
            <p className="font-bold">{t.readyTitle}</p>
            <p className="mt-1 leading-6">
              {t.readyDetail}{' '}
              {validityStartText(order.validityStartsOnInstall, locale)}.
            </p>
          </div>

          {env.ESIM_PROVIDER === 'mock' && (
            <p className="rounded-xl bg-warn px-4 py-3 text-xs leading-5 text-warn-ink">
              {t.mockNotice}
            </p>
          )}

          <EsimActivationCode code={profile.activationCode} />

          {isSafeImageUrl(profile.qrUrl) && (
            <div className="card p-5 text-center">
              <p className="text-sm font-bold">{t.qrTitle}</p>
              <p className="mt-1 text-xs text-muted">{t.qrDetail}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt={t.qrAlt}
                className="mx-auto mt-4 size-56 rounded-xl object-contain"
                src={profile.qrUrl}
              />
              <p className="mt-3 text-xs text-danger-ink">{t.qrWarning}</p>
            </div>
          )}

          <InstallSteps />

          {order.countryCode === 'CN' && !order.supportsChinaSocialApps && (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm leading-6 text-warn-ink">
              {t.chinaWarning}
            </p>
          )}

          <Link href={manageUrl} className="btn-secondary w-full">
            {t.manage}
          </Link>
          {profile.iccid && <p className="text-center text-xs text-faint">ICCID: {profile.iccid}</p>}
        </div>
      ) : (
        <div className="mt-7 space-y-5">
          <div
            aria-live="polite"
            className={`rounded-2xl p-5 ${
              order.status === 'DELIVERED' ? 'bg-mint text-mint-ink' : 'bg-warn text-warn-ink'
            }`}
          >
            <p className="font-bold">{copy.title}</p>
            <p className="mt-2 text-sm leading-6">{copy.detail}</p>
          </div>
          {order.status === 'PENDING_PAYMENT' && (
            <Link
              href={`/payment/${encodeURIComponent(order.publicCode)}?${tokenQuery}`}
              className="btn-primary w-full"
            >
              {t.pay}
            </Link>
          )}
          {order.kind === 'TOPUP' && order.status === 'DELIVERED' && (
            <Link href={manageUrl} className="btn-primary w-full">
              {t.viewBalance}
            </Link>
          )}
          {order.status === 'FAILED' && <SupportLine />}
        </div>
      )}
    </section>
  );
}
