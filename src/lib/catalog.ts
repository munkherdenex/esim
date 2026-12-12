import type { Locale } from '@/i18n/config';

export interface CountryCopy {
  name: string;
  /** Phrase for sentences: "Хятад руу" / "to China". */
  nameTo: string;
  tagline: string;
  description: string;
}

export interface Country {
  slug: string;
  code: 'CN' | 'KR';
  name: string;
  /** "Хятад руу" style phrase for sentences. */
  nameTo: string;
  englishName: string;
  tagline: string;
  description: string;
  accent: string;
  panel: string;
  /** English copy; the Mongolian copy is the top-level fields above. */
  en: CountryCopy;
}

export const countries: Country[] = [
  {
    slug: 'china',
    code: 'CN',
    name: 'Хятад',
    nameTo: 'Хятад руу',
    englishName: 'China',
    tagline: 'Хилийн цаана ч холбоотой',
    description: 'БНХАУ-д аялахдаа датагаа урьдчилан бэлдээрэй.',
    accent: 'text-rose-700',
    panel: 'bg-[#fff1ed]',
    en: {
      name: 'China',
      nameTo: 'to China',
      tagline: 'Connected across the border',
      description: 'Get your data ready before you travel to China.',
    },
  },
  {
    slug: 'south-korea',
    code: 'KR',
    name: 'Өмнөд Солонгос',
    nameTo: 'Өмнөд Солонгос руу',
    englishName: 'South Korea',
    tagline: 'Солонгосын аялалд бэлэн',
    description: 'Хот дотор ч, аяллын замдаа ч интернеттэй байгаарай.',
    accent: 'text-sky-800',
    panel: 'bg-[#edf6f5]',
    en: {
      name: 'South Korea',
      nameTo: 'to South Korea',
      tagline: 'Ready for your Korea trip',
      description: 'Stay online in the city and on the road.',
    },
  },
];

/** Country name, tagline etc. in the visitor's language. */
export function countryCopy(country: Country, locale: Locale): CountryCopy {
  if (locale === 'en') return country.en;
  return {
    name: country.name,
    nameTo: country.nameTo,
    tagline: country.tagline,
    description: country.description,
  };
}

export function getCountryBySlug(slug: string): Country | undefined {
  return countries.find((country) => country.slug === slug);
}

export function getCountryByCode(code: string): Country | undefined {
  return countries.find((country) => country.code === code);
}

const mntFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** ₮35,000 */
export function formatPriceMnt(priceMnt: number): string {
  return `₮${mntFormatter.format(priceMnt)}`;
}

/** 1 GB, 0.5 GB, 500 MB for sub-gigabyte plans. */
export function formatDataGb(dataGb: number): string {
  if (dataGb > 0 && dataGb < 1) return `${Math.round(dataGb * 1024)} MB`;
  return `${Number(dataGb.toFixed(2))} GB`;
}

export function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 2)} GB`;
  return `${Math.round(bytes / 1024 ** 2)} MB`;
}

export interface PackageValue {
  id: string;
  dataGb: number;
  validityDays: number;
  priceMnt: number;
}

/**
 * The cheapest price per GB among packages; ties go to the longer validity.
 * Returns undefined when there is nothing meaningful to compare.
 */
export function findBestValuePackage<T extends PackageValue>(
  packageList: T[],
): string | undefined {
  if (packageList.length < 2) return undefined;
  return packageList.reduce<T | undefined>((best, current) => {
    if (!best) return current;
    const currentPricePerGb = current.priceMnt / current.dataGb;
    const bestPricePerGb = best.priceMnt / best.dataGb;

    if (currentPricePerGb < bestPricePerGb) return current;
    if (
      currentPricePerGb === bestPricePerGb &&
      current.validityDays > best.validityDays
    ) {
      return current;
    }
    return best;
  }, undefined)?.id;
}
