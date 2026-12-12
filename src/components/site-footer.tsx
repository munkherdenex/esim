import Link from 'next/link';
import { env } from '@/lib/env';
import { countries } from '@/lib/catalog';

export function SiteFooter() {
  const phoneHref = env.SUPPORT_PHONE
    ? `tel:${env.SUPPORT_PHONE.replace(/[^\d+]/g, '')}`
    : undefined;
  const hasSupport = Boolean(
    env.SUPPORT_PHONE || env.SUPPORT_EMAIL || env.SUPPORT_FACEBOOK_URL,
  );

  return (
    <footer className="border-t border-[#e9ede6] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-3 sm:px-8">
        <div>
          <Link href="/" className="text-lg font-bold tracking-[-0.05em] text-[#173b33]">
            holbo<span className="text-[#ef8b57]">.</span>
          </Link>
          <p className="mt-2 max-w-xs leading-6 text-[#708077]">
            Монгол аялагчдад зориулсан аяллын eSIM. Биет SIM карт солих шаардлагагүй.
          </p>
        </div>

        <nav aria-label="Чиглэлүүд">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8b9a8f]">Чиглэл</p>
          <ul className="mt-3 space-y-2">
            {countries.map((country) => (
              <li key={country.slug}>
                <Link href={`/${country.slug}`} className="text-[#40564d] hover:text-[#173b33]">
                  {country.name} eSIM
                </Link>
              </li>
            ))}
            <li>
              <Link href="/#faq" className="text-[#40564d] hover:text-[#173b33]">
                Түгээмэл асуулт
              </Link>
            </li>
          </ul>
        </nav>

        {hasSupport && (
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8b9a8f]">Тусламж</p>
            <ul className="mt-3 space-y-2 text-[#40564d]">
              {env.SUPPORT_FACEBOOK_URL && (
                <li>
                  <a href={env.SUPPORT_FACEBOOK_URL} target="_blank" rel="noreferrer" className="hover:text-[#173b33]">
                    Messenger-ээр бичих ↗
                  </a>
                </li>
              )}
              {env.SUPPORT_PHONE && (
                <li>
                  <a href={phoneHref} className="hover:text-[#173b33]">
                    Утас: {env.SUPPORT_PHONE}
                  </a>
                </li>
              )}
              {env.SUPPORT_EMAIL && (
                <li>
                  <a href={`mailto:${env.SUPPORT_EMAIL}`} className="hover:text-[#173b33]">
                    {env.SUPPORT_EMAIL}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <p className="border-t border-[#f0f2ee] py-4 text-center text-xs text-[#9aa79e]">
        © {new Date().getFullYear()} Holbo
      </p>
    </footer>
  );
}
