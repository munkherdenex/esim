import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CountryFlag } from '@/components/country-flag';
import { PackageCard } from '@/components/package-card';
import {
  countries,
  findBestValuePackage,
  formatPriceMnt,
  getCountryBySlug,
} from '@/lib/catalog';
import { getActivePackages } from '@/server/packages/get-active-packages';

export const dynamic = 'force-dynamic';

interface CountryPageProps {
  params: Promise<{ country: string }>;
}

export function generateStaticParams() {
  return countries.map(({ slug }) => ({ country: slug }));
}

export async function generateMetadata({ params }: CountryPageProps): Promise<Metadata> {
  const country = getCountryBySlug((await params).country);
  if (!country) return { title: 'Улс олдсонгүй' };

  const title = `${country.name} eSIM — аяллын дата багц`;
  const description = `${country.nameTo} аялахдаа роуминггүйгээр интернет ашиглах eSIM дата багц. QPay-ээр төлөөд QR кодоо шууд аваарай.`;
  return {
    title,
    description,
    alternates: { canonical: `/${country.slug}` },
    openGraph: { title, description, locale: 'mn_MN', type: 'website', url: `/${country.slug}` },
  };
}

export default async function CountryPage({ params }: CountryPageProps) {
  const country = getCountryBySlug((await params).country);
  if (!country) notFound();

  const availablePackages = await getActivePackages(country.code);
  const bestValuePackageId = findBestValuePackage(availablePackages);
  const lowestPrice = availablePackages.reduce<number | undefined>(
    (lowest, item) => (lowest === undefined || item.priceMnt < lowest ? item.priceMnt : lowest),
    undefined,
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-8 sm:pb-24 sm:pt-12">
      <Link href="/" className="back-link">
        <span aria-hidden="true">←</span>
        Улс сонгох
      </Link>

      <div className="mt-6 flex items-start gap-4 sm:mt-10 sm:gap-6">
        <span className="grid size-16 shrink-0 place-items-center rounded-[22px] bg-white shadow-[0_6px_24px_-18px_rgba(22,52,43,0.5)] sm:size-20">
          <CountryFlag code={country.code} className="h-8 w-12 sm:h-10 sm:w-15" />
        </span>
        <div className="pt-1">
          <p className="text-sm font-semibold text-sage">{country.tagline}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-[-0.05em] sm:text-5xl">
            {country.name} eSIM
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted sm:text-base sm:leading-7">
            {country.description}
            {lowestPrice !== undefined && <> Эхлэх үнэ {formatPriceMnt(lowestPrice)}.</>}
          </p>
        </div>
      </div>

      {country.code === 'CN' && (
        <p className="mt-6 rounded-2xl bg-[#f2f5ef] px-4 py-3 text-sm leading-6 text-[#4f6157]">
          Хятадад Google, Facebook, Instagram, WhatsApp хаалттай. Эдгээрийг
          ашиглах бол <strong>“Google, Facebook, Instagram ажиллана”</strong> гэсэн
          тэмдэгтэй багцыг сонгоорой.
        </p>
      )}

      <div className="mt-8 sm:mt-12">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow text-faint">ТАНД ТОХИРОХ БАГЦ</p>
            <h2 className="mt-1 text-xl font-bold tracking-[-0.03em] sm:text-2xl">Дата багцууд</h2>
          </div>
          {availablePackages.length > 0 && (
            <span className="pb-1 text-xs font-medium text-faint sm:text-sm">
              {availablePackages.length} багц
            </span>
          )}
        </div>

        {availablePackages.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {availablePackages.map((item) => (
              <PackageCard
                key={item.id}
                packageId={item.id}
                dataGb={item.dataGb}
                validityDays={item.validityDays}
                priceMnt={item.priceMnt}
                supportsChinaSocialApps={country.code === 'CN' && item.supportsChinaSocialApps}
                supportsTopUp={item.supportsTopUp}
                validityStartsOnInstall={item.validityStartsOnInstall}
                networkSpeed={item.networkSpeed}
                bestValue={item.id === bestValuePackageId}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-[#cfd9d0] bg-white px-6 py-12 text-center sm:py-16">
            <h3 className="text-lg font-bold">Багцуудыг удахгүй нэмнэ</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
              Энэ чиглэлийн багцууд одоогоор худалдаанд гараагүй байна.
            </p>
            <Link href="/" className="btn-primary mt-5">
              Бусад улс үзэх
            </Link>
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <Link href="/compatibility" className="card flex items-center justify-between gap-4 p-5 hover:border-sage">
          <span>
            <span className="block font-bold">Утас тань eSIM дэмждэг үү?</span>
            <span className="mt-1 block text-sm text-muted">Худалдан авахаасаа өмнө 1 минутад шалгаарай.</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
        <Link href="/guide" className="card flex items-center justify-between gap-4 p-5 hover:border-sage">
          <span>
            <span className="block font-bold">Хэрхэн суулгах вэ?</span>
            <span className="mt-1 block text-sm text-muted">iPhone, Android суулгах заавар.</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
