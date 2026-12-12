export const LOCALES = ['mn', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'mn';
export const LOCALE_COOKIE = 'holbo_lang';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Declares one feature's copy in every language. TypeScript infers the shape
 * from the Mongolian entry and requires English to match it, so a missing or
 * misspelled key fails the build. Values may be strings or functions
 * (for interpolation, plurals, etc.).
 *
 *   const messages = defineMessages({ mn: { title: 'Сайн уу' }, en: { title: 'Hello' } });
 *   messages[locale].title
 */
export function defineMessages<T extends Record<string, unknown>>(
  messages: { mn: T; en: NoInfer<T> },
): Record<Locale, T> {
  return messages;
}

/** BCP 47 tag for Intl date/number formatting. */
export function intlLocale(locale: Locale): string {
  return locale === 'mn' ? 'mn-MN' : 'en-GB';
}

/** Formats a date in Ulaanbaatar time for the given locale. */
export function formatDateTime(
  value: Date | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: 'Asia/Ulaanbaatar',
    ...options,
  }).format(new Date(value));
}
