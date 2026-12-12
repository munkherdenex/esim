import type { Metadata } from 'next';
import Link from 'next/link';
import { validityStartText } from '@/components/package-card';
import { notFound } from 'next/navigation';
import { CheckoutForm } from '@/components/checkout-form';
import { countryCopy, formatDataGb, formatPriceMnt } from '@/lib/catalog';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { getCheckoutPackage } from '@/server/packages/get-checkout-package';

export const dynamic = 'force-dynamic';

const messages = defineMessages({
  mn: {
    metaTitle: 'Захиалга баталгаажуулах',
    back: '← Багц руу буцах',
    eyebrow: 'ТӨЛБӨР ТӨЛӨХ',
    title: 'Захиалгаа баталгаажуулна уу',
    selectedPackage: 'СОНГОСОН БАГЦ',
    validity: (days: number) => `${days} хоног хүчинтэй`,
    qrAfterPayment: 'Төлбөр баталгаажмагц QR код энэ хуудсанд гарна',
    dataOnly: 'Зөвхөн мобайл дата (дуудлага, SMS ороогүй)',
    chinaSocialApps: 'Google, Facebook, Instagram ажиллана',
    contactDetails: 'Холбоо барих мэдээлэл',
  },
  en: {
    metaTitle: 'Confirm your order',
    back: '← Back to packages',
    eyebrow: 'CHECKOUT',
    title: 'Confirm your order',
    selectedPackage: 'SELECTED PACKAGE',
    validity: (days: number) => `Valid for ${days} ${days === 1 ? 'day' : 'days'}`,
    qrAfterPayment: 'Your QR code appears on this page as soon as payment is confirmed',
    dataOnly: 'Mobile data only (no calls or SMS)',
    chinaSocialApps: 'Google, Facebook and Instagram work',
    contactDetails: 'Contact details',
  },
});

export async function generateMetadata(): Promise<Metadata> {
  const t = messages[await getLocale()];
  return {
    title: t.metaTitle,
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ packageId?: string }>;
}) {
  const { packageId } = await searchParams;
  const item = packageId ? await getCheckoutPackage(packageId) : undefined;
  if (!item) notFound();
  const locale = await getLocale();
  const t = messages[locale];

  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <Link href={`/${item.country.slug}`} className="back-link">
        {t.back}
      </Link>
      <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
            {t.title}
          </h1>
          <div className="card mt-6 p-5 sm:mt-8 sm:p-6">
            <p className="eyebrow text-faint">{t.selectedPackage}</p>
            <div className="mt-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-lg font-bold">
                  {countryCopy(item.country, locale).name} · {formatDataGb(item.dataGb)}
                </p>
                <p className="mt-1 text-sm text-muted">{t.validity(item.validityDays)}</p>
              </div>
              <p className="shrink-0 text-xl font-bold">{formatPriceMnt(item.priceMnt)}</p>
            </div>
            <ul className="mt-4 space-y-1.5 border-t border-[#edf0eb] pt-4 text-sm leading-6 text-muted">
              <li>• {t.qrAfterPayment}</li>
              <li>• {validityStartText(item.validityStartsOnInstall, locale)}</li>
              <li>• {t.dataOnly}</li>
              {item.country.code === 'CN' && item.supportsChinaSocialApps && (
                <li className="font-medium text-mint-ink">• {t.chinaSocialApps}</li>
              )}
            </ul>
          </div>
        </div>
        <div className="rounded-[26px] border border-line bg-white p-5 shadow-[0_18px_55px_-42px_rgba(22,52,43,0.4)] sm:p-7">
          <h2 className="mb-5 text-lg font-bold">{t.contactDetails}</h2>
          <CheckoutForm packageId={item.id} priceMnt={item.priceMnt} />
        </div>
      </div>
    </section>
  );
}
