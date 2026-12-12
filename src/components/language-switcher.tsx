'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setLocaleAction } from '@/i18n/actions';
import { LOCALES, type Locale } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';
import { cn } from '@/lib/utils';

const labels: Record<Locale, { short: string; full: string }> = {
  mn: { short: 'MN', full: 'Монгол' },
  en: { short: 'EN', full: 'English' },
};

/** Segmented MN | EN control. Stores the choice in a cookie and re-renders. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const current = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(locale: Locale) {
    if (locale === current || pending) return;
    startTransition(async () => {
      await setLocaleAction(locale);
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label="Language / Хэл"
      // cn() lets callers override display (e.g. `hidden sm:inline-flex`).
      className={cn('inline-flex rounded-full border border-[#dfe5dc] bg-white p-0.5', pending && 'opacity-60', className)}
    >
      {LOCALES.map((locale) => {
        const active = locale === current;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            aria-pressed={active}
            aria-label={labels[locale].full}
            title={labels[locale].full}
            onClick={() => choose(locale)}
            className={`min-h-9 min-w-10 rounded-full px-2.5 text-xs font-bold transition ${
              active ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {labels[locale].short}
          </button>
        );
      })}
    </div>
  );
}
