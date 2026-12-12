'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLocale } from '@/i18n/locale-provider';
import { LanguageSwitcher } from './language-switcher';
import { navMessages } from './shop-nav-messages';

/** Phone-only menu: secondary pages and the language switch. */
export function MobileMenu() {
  const t = navMessages[useLocale()];
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const links = [
    { href: '/guide', label: t.guide },
    { href: '/compatibility', label: t.compatibility },
    { href: '/my-esim', label: t.myEsim },
    { href: '/terms', label: t.terms },
  ];

  return (
    <div className="sm:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? t.closeMenu : t.openMenu}
        onClick={() => setOpen((value) => !value)}
        className="grid size-11 place-items-center rounded-full border border-[#dfe5dc] bg-white text-ink"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full border-b border-[#e6e9e2] bg-canvas px-4 pb-5 pt-2 shadow-[0_18px_30px_-24px_rgba(22,52,43,0.45)]"
        >
          <nav aria-label={t.mainMenu} className="flex flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
                className="flex min-h-12 items-center border-b border-[#eef1ec] text-base font-semibold text-ink-soft aria-[current=page]:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm font-semibold text-muted">{t.language}</span>
            <LanguageSwitcher />
          </div>
        </div>
      )}
    </div>
  );
}
