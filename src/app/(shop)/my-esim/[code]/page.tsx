import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SupportLine } from '@/components/shop-footer';
import { TopUpOptions } from '@/components/topup-button';
import { defineMessages, formatDateTime, type Locale } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { countryCopy, formatBytes, formatDataGb, formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { maskPhone } from '@/lib/phone';
import {
  canTopUp,
  getEsimDetails,
  getEsimUsage,
  getTopUpOptions,
  MY_ESIM_COOKIE,
  resolveManagedEsim,
  type EsimUsageView,
} from '@/server/my-esim/service';
import { isWellFormedAccessToken } from '@/server/orders/token';

export const dynamic = 'force-dynamic';

const messages = defineMessages({
  mn: {
    metaTitle: 'Миний eSIM',
    esimStatus: {
      GOT_RESOURCE: 'Суулгахад бэлэн',
      IN_USE: 'Ашиглаж байна',
      USED_UP: 'Дата дууссан',
      USED_EXPIRED: 'Хугацаа дууссан',
      UNUSED_EXPIRED: 'Ашиглаагүй, хугацаа дууссан',
      CANCEL: 'Цуцлагдсан',
      SUSPENDED: 'Түр зогссон',
      REVOKED: 'Хаагдсан',
    } as Record<string, string>,
    backLink: '← Өөр eSIM хайх',
    eyebrow: 'МИНИЙ ESIM',
    originalPlan: (data: string, days: number) => `Анхны багц ${data} / ${days} хоног`,
    dataBalance: 'Дата үлдэгдэл',
    usedDataLabel: 'Ашигласан дата',
    used: 'Ашигласан',
    expires: 'Дуусах хугацаа',
    usageDelay:
      'Операторын мэдээлэл 2-3 цаг тутам шинэчлэгддэг тул бодит хэрэглээнээс хоцорч харагдаж болно.',
    lastUpdated: (date: string) => ` Сүүлд: ${date}.`,
    usageError: 'Дата үлдэгдлийг одоогоор татаж чадсангүй. Түр хүлээгээд дахин оролдоно уу.',
    noUsage: 'Мэдээлэл алга.',
    topUpHeading: 'Нэмэлт дата цэнэглэх',
    topUpIntro: 'Шинэ eSIM суулгах шаардлагагүй — одоогийн eSIM-д тань нэмэгдэнэ.',
    notToppable: 'Энэ eSIM-ийн хугацаа дууссан тул цэнэглэх боломжгүй. Шинэ eSIM худалдан авна уу.',
    topUpError: 'Цэнэглэх багцуудыг одоогоор татаж чадсангүй. Дахин оролдоно уу.',
    noTopUps: 'Энэ eSIM-д цэнэглэх багц одоогоор алга.',
    historyHeading: 'Цэнэглэлтийн түүх',
    days: (days: number) => `${days} хоног`,
    topUpDelivered: 'Амжилттай',
    topUpFailed: 'Шалгаж байна',
    topUpPending: 'Хийгдэж байна',
  },
  en: {
    metaTitle: 'My eSIM',
    esimStatus: {
      GOT_RESOURCE: 'Ready to install',
      IN_USE: 'In use',
      USED_UP: 'Data used up',
      USED_EXPIRED: 'Expired',
      UNUSED_EXPIRED: 'Expired (never used)',
      CANCEL: 'Cancelled',
      SUSPENDED: 'Suspended',
      REVOKED: 'Revoked',
    },
    backLink: '← Look up another eSIM',
    eyebrow: 'MY ESIM',
    originalPlan: (data: string, days: number) => `Original plan ${data} / ${days} ${days === 1 ? 'day' : 'days'}`,
    dataBalance: 'Data balance',
    usedDataLabel: 'Data used',
    used: 'Used',
    expires: 'Expires',
    usageDelay:
      'Carrier data is updated every 2–3 hours, so it may lag behind your actual usage.',
    lastUpdated: (date: string) => ` Last updated: ${date}.`,
    usageError: "We couldn't load your data balance right now. Please wait a moment and try again.",
    noUsage: 'No information available.',
    topUpHeading: 'Top up data',
    topUpIntro: 'No need to install a new eSIM — the data is added to your current one.',
    notToppable: 'This eSIM has expired and can no longer be topped up. Please buy a new eSIM.',
    topUpError: "We couldn't load top-up plans right now. Please try again.",
    noTopUps: 'No top-up plans are available for this eSIM right now.',
    historyHeading: 'Top-up history',
    days: (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`,
    topUpDelivered: 'Successful',
    topUpFailed: 'Under review',
    topUpPending: 'Processing',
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

function formatDate(value: string | undefined, locale: Locale): string | undefined {
  if (!value) return undefined;
  const date = new Date(value.replace(/\+0000$/, 'Z'));
  return Number.isNaN(date.getTime()) ? undefined : formatDateTime(date, locale);
}

export default async function ManageEsimPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ code }, { t }, locale] = await Promise.all([params, searchParams, getLocale()]);
  const m = messages[locale];
  const accessToken = isWellFormedAccessToken(t) ? t : undefined;
  const orderId = await resolveManagedEsim({
    publicCode: code,
    sessionToken: (await cookies()).get(MY_ESIM_COOKIE)?.value,
    accessToken,
  });
  if (!orderId) redirect(`/my-esim?expired=1&code=${encodeURIComponent(code)}`);

  const details = await getEsimDetails(orderId);
  if (!details || details.status !== 'DELIVERED' || !details.esimTranNo) {
    redirect(`/my-esim?code=${encodeURIComponent(code)}`);
  }

  let usage: EsimUsageView | undefined;
  let usageError = false;
  try {
    usage = await getEsimUsage(details.esimTranNo);
  } catch (error) {
    console.error('eSIM usage lookup failed:', error);
    usageError = true;
  }
  const esimStatus = usage?.esimStatus ?? details.esimStatus ?? undefined;
  const toppable = canTopUp(esimStatus);
  let topUpOptions: Awaited<ReturnType<typeof getTopUpOptions>> = [];
  let topUpError = false;
  if (toppable) {
    try {
      topUpOptions = await getTopUpOptions(orderId);
    } catch (error) {
      console.error('Top-up options lookup failed:', error);
      topUpError = true;
    }
  }

  const country = getCountryByCode(details.countryCode);
  const countryName = country ? countryCopy(country, locale).name : details.countryCode;
  const expiresAt = usage ? formatDate(usage.expiresAt, locale) : undefined;
  const lastUpdated = usage ? formatDate(usage.lastUpdateTime, locale) : undefined;
  const usedPercent =
    usage && usage.totalBytes > 0
      ? Math.min(100, Math.round((usage.usedBytes / usage.totalBytes) * 100))
      : 0;
  const remainingBytes = usage ? Math.max(0, usage.totalBytes - usage.usedBytes) : 0;

  return (
    <section className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-8 sm:pt-12">
      <Link href="/my-esim" className="back-link">
        {m.backLink}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">{m.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em]">
          {countryName} eSIM
        </h1>
        <p className="mt-2 text-sm text-muted">
          <span className="font-mono">{details.publicCode}</span> · {maskPhone(details.customerPhone)} ·
          {' '}{m.originalPlan(formatDataGb(details.dataGb), details.validityDays)}
        </p>
      </div>

      <div className="card mt-6 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">{m.dataBalance}</p>
          {esimStatus && (
            <span className="rounded-full bg-field px-3 py-1 text-xs font-semibold text-ink-soft">
              {m.esimStatus[esimStatus] ?? esimStatus}
            </span>
          )}
        </div>
        {usage ? (
          <>
            <p className="mt-4 text-3xl font-bold tracking-tight">
              {formatBytes(remainingBytes)}
              <span className="ml-2 text-base font-medium text-muted">
                / {formatBytes(usage.totalBytes)}
              </span>
            </p>
            <div
              className="mt-3 h-3 overflow-hidden rounded-full bg-field"
              role="progressbar"
              aria-valuenow={usedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={m.usedDataLabel}
            >
              <div
                className={`h-full rounded-full ${usedPercent > 85 ? 'bg-accent' : 'bg-sage'}`}
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-faint">{m.used}</dt>
                <dd className="font-semibold">{formatBytes(usage.usedBytes)}</dd>
              </div>
              {expiresAt && (
                <div>
                  <dt className="text-xs text-faint">{m.expires}</dt>
                  <dd className="font-semibold">{expiresAt}</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-xs leading-5 text-faint">
              {m.usageDelay}
              {lastUpdated && m.lastUpdated(lastUpdated)}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {usageError ? m.usageError : m.noUsage}
          </p>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">{m.topUpHeading}</h2>
        <p className="mt-1 text-sm text-muted">
          {m.topUpIntro}
        </p>
        <div className="mt-4">
          {!toppable ? (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">
              {m.notToppable}
            </p>
          ) : topUpError ? (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">
              {m.topUpError}
            </p>
          ) : topUpOptions.length === 0 ? (
            <p className="rounded-xl bg-field px-4 py-3 text-sm text-muted">
              {m.noTopUps}
            </p>
          ) : (
            <TopUpOptions publicCode={details.publicCode} accessToken={accessToken} options={topUpOptions} />
          )}
        </div>
      </div>

      {details.topUps.length > 0 && (
        <div className="mt-8">
          <h2 className="font-bold">{m.historyHeading}</h2>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white text-sm">
            {details.topUps.map((topUp) => (
              <li key={topUp.publicCode} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  {formatDataGb(topUp.dataGb)} · {m.days(topUp.validityDays)}
                  <span className="block font-mono text-xs text-faint">{topUp.publicCode}</span>
                </span>
                <span className="text-right">
                  {formatPriceMnt(topUp.priceMnt)}
                  <span className="block text-xs text-faint">
                    {topUp.status === 'DELIVERED' ? m.topUpDelivered : topUp.status === 'FAILED' ? m.topUpFailed : m.topUpPending}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <SupportLine className="mt-8" />
    </section>
  );
}
