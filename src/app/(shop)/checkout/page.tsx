import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckoutForm } from '@/components/checkout-form';
import { validityStartText } from '@/components/package-card';
import { formatDataGb, formatPriceMnt } from '@/lib/catalog';
import { getCheckoutPackage } from '@/server/packages/get-checkout-package';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Захиалга баталгаажуулах',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ packageId?: string }>;
}) {
  const { packageId } = await searchParams;
  const item = packageId ? await getCheckoutPackage(packageId) : undefined;
  if (!item) notFound();

  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <Link href={`/${item.country.slug}`} className="back-link">
        ← Багц руу буцах
      </Link>
      <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
        <div>
          <p className="eyebrow">ТӨЛБӨР ТӨЛӨХ</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">
            Захиалгаа баталгаажуулна уу
          </h1>
          <div className="card mt-6 p-5 sm:mt-8 sm:p-6">
            <p className="eyebrow text-faint">СОНГОСОН БАГЦ</p>
            <div className="mt-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-lg font-bold">
                  {item.country.name} · {formatDataGb(item.dataGb)}
                </p>
                <p className="mt-1 text-sm text-muted">{item.validityDays} хоног хүчинтэй</p>
              </div>
              <p className="shrink-0 text-xl font-bold">{formatPriceMnt(item.priceMnt)}</p>
            </div>
            <ul className="mt-4 space-y-1.5 border-t border-[#edf0eb] pt-4 text-sm leading-6 text-muted">
              <li>• Төлбөр баталгаажмагц QR код энэ хуудсанд гарна</li>
              <li>• {validityStartText(item.validityStartsOnInstall)}</li>
              <li>• Зөвхөн мобайл дата (дуудлага, SMS ороогүй)</li>
              {item.country.code === 'CN' && item.supportsChinaSocialApps && (
                <li className="font-medium text-mint-ink">• Google, Facebook, Instagram ажиллана</li>
              )}
            </ul>
          </div>
        </div>
        <div className="rounded-[26px] border border-line bg-white p-5 shadow-[0_18px_55px_-42px_rgba(22,52,43,0.4)] sm:p-7">
          <h2 className="mb-5 text-lg font-bold">Холбоо барих мэдээлэл</h2>
          <CheckoutForm packageId={item.id} priceMnt={item.priceMnt} />
        </div>
      </div>
    </section>
  );
}
