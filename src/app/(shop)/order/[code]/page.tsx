import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AutoRefresh } from '@/components/auto-refresh';
import { EsimActivationCode } from '@/components/esim-activation-code';
import { InstallSteps } from '@/components/install-steps';
import { validityStartText } from '@/components/package-card';
import { SupportLine } from '@/components/shop-footer';
import { formatDataGb, getCountryByCode } from '@/lib/catalog';
import { env } from '@/lib/env';
import { customerStatusCopy, SETTLED_STATUSES } from '@/lib/order-status';
import { deliveredProfile, findOrderByAccessToken } from '@/server/orders/access';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Миний eSIM',
  robots: { index: false, follow: false },
  // The URL carries the secret token; never leak it to third parties.
  referrer: 'no-referrer',
};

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
  const [{ code }, { t: accessToken }] = await Promise.all([params, searchParams]);
  const order = await findOrderByAccessToken(code, accessToken);
  if (!order || !accessToken) notFound();

  const country = getCountryByCode(order.countryCode);
  const profile = deliveredProfile(order);
  const copy = customerStatusCopy(order.status, order.kind);
  const tokenQuery = `t=${encodeURIComponent(accessToken)}`;
  const manageUrl = `/my-esim/${encodeURIComponent(order.publicCode)}?${tokenQuery}`;

  return (
    <section className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <AutoRefresh active={!SETTLED_STATUSES.includes(order.status)} />
      <div>
        <p className="eyebrow">{order.kind === 'TOPUP' ? 'ДАТА ЦЭНЭГЛЭЛТ' : 'МИНИЙ ESIM'}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
          {country?.name ?? order.countryCode} eSIM
        </h1>
        <p className="mt-2 text-sm text-muted">
          {formatDataGb(order.dataGb)} · {order.validityDays} хоног ·{' '}
          <span className="font-mono">{order.publicCode}</span>
        </p>
      </div>

      {profile ? (
        <div className="mt-7 space-y-5">
          <div className="rounded-2xl bg-mint p-4 text-sm text-mint-ink">
            <p className="font-bold">Таны eSIM бэлэн боллоо</p>
            <p className="mt-1 leading-6">
              Нислэгээс өмнө гэртээ, Wi-Fi-д холбогдсон үедээ суулгаарай.{' '}
              {validityStartText(order.validityStartsOnInstall)}.
            </p>
          </div>

          {env.ESIM_PROVIDER === 'mock' && (
            <p className="rounded-xl bg-warn px-4 py-3 text-xs leading-5 text-warn-ink">
              Хөгжүүлэлтийн mock профайл: бодит сүлжээнд холбогдохгүй, суулгах боломжгүй.
            </p>
          )}

          <EsimActivationCode code={profile.activationCode} />

          {isSafeImageUrl(profile.qrUrl) && (
            <div className="card p-5 text-center">
              <p className="text-sm font-bold">Өөр төхөөрөмжөөс QR уншуулах</p>
              <p className="mt-1 text-xs text-muted">
                Энэ дэлгэцийг өөр утас, компьютер дээр нээгээд уншуулна.
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Таны eSIM QR код"
                className="mx-auto mt-4 size-56 rounded-xl object-contain"
                src={profile.qrUrl}
              />
              <p className="mt-3 text-xs text-danger-ink">
                QR кодыг зөвхөн нэг удаа суулгана. Бусдад бүү дамжуулаарай.
              </p>
            </div>
          )}

          <InstallSteps />

          {order.countryCode === 'CN' && !order.supportsChinaSocialApps && (
            <p className="rounded-xl bg-warn px-4 py-3 text-sm leading-6 text-warn-ink">
              Энэ багцаар Хятадад Google, Facebook, Instagram, WhatsApp ажиллахгүй байж
              болно. WeChat ашиглахыг зөвлөж байна.
            </p>
          )}

          <Link href={manageUrl} className="btn-secondary w-full">
            Дата үлдэгдэл шалгах, цэнэглэх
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
              Төлбөр төлөх
            </Link>
          )}
          {order.kind === 'TOPUP' && order.status === 'DELIVERED' && (
            <Link href={manageUrl} className="btn-primary w-full">
              Дата үлдэгдэл харах
            </Link>
          )}
          {order.status === 'FAILED' && <SupportLine />}
        </div>
      )}
    </section>
  );
}
