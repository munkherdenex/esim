import Link from 'next/link';
import { countryCopy, formatPriceMnt, type Country } from '@/lib/catalog';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { CountryFlag } from './country-flag';

const messages = defineMessages({
  mn: { startingAt: 'Эхлэх үнэ' },
  en: { startingAt: 'From' },
});

export async function CountryCard({
  country,
  startingPriceMnt,
}: {
  country: Country;
  startingPriceMnt?: number;
}) {
  const locale = await getLocale();
  const t = messages[locale];
  const copy = countryCopy(country, locale);
  return (
    <Link
      href={`/${country.slug}`}
      className={`group relative flex min-h-[220px] flex-col overflow-hidden rounded-[28px] ${country.panel} p-6 transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_45px_-28px_rgba(22,52,43,0.4)] sm:min-h-[276px] sm:p-8`}
    >
      <span
        aria-hidden="true"
        className="absolute -right-7 -top-10 select-none text-[150px] font-bold leading-none opacity-[0.08] transition-transform duration-300 group-hover:scale-110 sm:text-[180px]"
      >
        {country.code}
      </span>
      <span className="relative grid size-12 place-items-center rounded-2xl bg-white/80 shadow-sm">
        <CountryFlag code={country.code} className="h-7 w-10" />
      </span>
      <div className="relative mt-auto pt-8">
        <p className={`text-sm font-bold ${country.accent}`}>{copy.tagline}</p>
        <h2 className="mt-1 text-[27px] font-bold tracking-[-0.04em] text-ink sm:text-3xl">
          {copy.name}
        </h2>
        <p className="mt-2 max-w-xs pr-12 text-sm leading-6 text-[#53665d]">
          {startingPriceMnt !== undefined ? (
            <>
              {t.startingAt}{' '}
              <span className="font-bold text-ink">{formatPriceMnt(startingPriceMnt)}</span>
            </>
          ) : (
            copy.description
          )}
        </p>
      </div>
      <span
        aria-hidden="true"
        className="absolute bottom-7 right-7 grid size-10 place-items-center rounded-full bg-white text-xl text-ink transition group-hover:translate-x-1"
      >
        →
      </span>
    </Link>
  );
}
