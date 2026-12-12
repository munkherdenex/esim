import Link from 'next/link';
import { getLocale } from '@/i18n/server';
import { LanguageSwitcher } from './language-switcher';
import { MobileMenu } from './mobile-menu';
import { navMessages } from './shop-nav-messages';

export async function ShopHeader() {
  const t = navMessages[await getLocale()];
  return (
    <header className="sticky top-0 z-20 border-b border-[#e6e9e2] bg-canvas/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-18 sm:px-8">
        <Link href="/" aria-label={t.home} className="inline-flex min-h-11 items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[#143b32] text-lg font-bold text-white">
            h
          </span>
          <span className="text-[21px] font-bold tracking-[-0.06em] text-ink">
            holbo<span className="text-accent">.</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <nav aria-label={t.mainMenu} className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/guide"
              className="hidden min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink-soft transition hover:text-ink sm:inline-flex"
            >
              {t.guide}
            </Link>
            <Link
              href="/compatibility"
              className="hidden min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink-soft transition hover:text-ink md:inline-flex"
            >
              {t.compatibility}
            </Link>
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Link
              href="/my-esim"
              className="inline-flex min-h-11 items-center rounded-full border border-[#dfe5dc] bg-white px-4 text-sm font-semibold text-ink-soft transition hover:border-ink hover:text-ink"
            >
              {t.myEsim}
            </Link>
          </nav>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
