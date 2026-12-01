import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SupportLine } from '@/components/shop-footer';
import { TopUpOptions } from '@/components/topup-button';
import { formatBytes, formatDataGb, formatPriceMnt, getCountryByCode } from '@/lib/catalog';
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

export const metadata: Metadata = {
  title: 'Миний eSIM',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

const esimStatusText: Record<string, string> = {
  GOT_RESOURCE: 'Суулгахад бэлэн',
  IN_USE: 'Ашиглаж байна',
  USED_UP: 'Дата дууссан',
  USED_EXPIRED: 'Хугацаа дууссан',
  UNUSED_EXPIRED: 'Ашиглаагүй, хугацаа дууссан',
  CANCEL: 'Цуцлагдсан',
  SUSPENDED: 'Түр зогссон',
  REVOKED: 'Хаагдсан',
};

const dateFormatter = new Intl.DateTimeFormat('mn-MN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Ulaanbaatar',
});

function formatDate(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value.replace(/\+0000$/, 'Z'));
  return Number.isNaN(date.getTime()) ? undefined : dateFormatter.format(date);
}

export default async function ManageEsimPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ code }, { t }] = await Promise.all([params, searchParams]);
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
  const usedPercent =
    usage && usage.totalBytes > 0
      ? Math.min(100, Math.round((usage.usedBytes / usage.totalBytes) * 100))
      : 0;
  const remainingBytes = usage ? Math.max(0, usage.totalBytes - usage.usedBytes) : 0;

  return (
    <section className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-8 sm:pt-12">
      <Link href="/my-esim" className="back-link">
        ← Өөр eSIM хайх
      </Link>
      <div className="mt-6">
        <p className="eyebrow">МИНИЙ ESIM</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em]">
          {country?.name ?? details.countryCode} eSIM
        </h1>
        <p className="mt-2 text-sm text-muted">
          <span className="font-mono">{details.publicCode}</span> · {maskPhone(details.customerPhone)} ·
          Анхны багц {formatDataGb(details.dataGb)} / {details.validityDays} хоног
        </p>
      </div>

      <div className="card mt-6 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">Дата үлдэгдэл</p>
          {esimStatus && (
            <span className="rounded-full bg-field px-3 py-1 text-xs font-semibold text-ink-soft">
              {esimStatusText[esimStatus] ?? esimStatus}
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
              aria-label="Ашигласан дата"
            >
              <div
                className={`h-full rounded-full ${usedPercent > 85 ? 'bg-accent' : 'bg-sage'}`}
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-faint">Ашигласан</dt>
                <dd className="font-semibold">{formatBytes(usage.usedBytes)}</dd>
              </div>
              {formatDate(usage.expiresAt) && (
                <div>
                  <dt className="text-xs text-faint">Дуусах хугацаа</dt>
                  <dd className="font-semibold">{formatDate(usage.expiresAt)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-4 text-xs leading-5 text-faint">
              Операторын мэдээлэл 2-3 цаг тутам шинэчлэгддэг тул бодит хэрэглээнээс
              хоцорч харагдаж болно.
              {formatDate(usage.lastUpdateTime) && <> Сүүлд: {formatDate(usage.lastUpdateTime)}.</>}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {usageError
              ? 'Дата үлдэгдлийг одоогоор татаж чадсангүй. Түр хүлээгээд дахин оролдоно уу.'
              : 'Мэдээлэл алга.'}
          </p>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">Нэмэлт дата цэнэглэх</h2>
        <p className="mt-1 text-sm text-muted">
          Шинэ eSIM суулгах шаардлагагүй — одоогийн eSIM-д тань нэмэгдэнэ.
        </p>
        <div className="mt-4">
          {!toppable ? (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">
              Энэ eSIM-ийн хугацаа дууссан тул цэнэглэх боломжгүй. Шинэ eSIM худалдан авна уу.
            </p>
          ) : topUpError ? (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm text-warn-ink">
              Цэнэглэх багцуудыг одоогоор татаж чадсангүй. Дахин оролдоно уу.
            </p>
          ) : topUpOptions.length === 0 ? (
            <p className="rounded-xl bg-field px-4 py-3 text-sm text-muted">
              Энэ eSIM-д цэнэглэх багц одоогоор алга.
            </p>
          ) : (
            <TopUpOptions publicCode={details.publicCode} accessToken={accessToken} options={topUpOptions} />
          )}
        </div>
      </div>

      {details.topUps.length > 0 && (
        <div className="mt-8">
          <h2 className="font-bold">Цэнэглэлтийн түүх</h2>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white text-sm">
            {details.topUps.map((topUp) => (
              <li key={topUp.publicCode} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  {formatDataGb(topUp.dataGb)} · {topUp.validityDays} хоног
                  <span className="block font-mono text-xs text-faint">{topUp.publicCode}</span>
                </span>
                <span className="text-right">
                  {formatPriceMnt(topUp.priceMnt)}
                  <span className="block text-xs text-faint">
                    {topUp.status === 'DELIVERED' ? 'Амжилттай' : topUp.status === 'FAILED' ? 'Шалгаж байна' : 'Хийгдэж байна'}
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
