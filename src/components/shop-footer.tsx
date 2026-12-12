import Link from 'next/link';
import { env } from '@/lib/env';
import { formatMongolianPhone } from '@/lib/phone';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    tagline: 'Монгол аялагчдад зориулсан аяллын eSIM. QR кодоор суулгаад, очсон даруйдаа интернеттэй.',
    help: 'Тусламж',
    compatibility: 'Утас eSIM дэмждэг эсэх',
    guide: 'Суулгах заавар',
    myEsim: 'Дата үлдэгдэл, цэнэглэх',
    terms: 'Үйлчилгээ ба буцаалтын нөхцөл',
    contact: 'Холбоо барих',
    keepOrderCode: 'Захиалгын дугаараа хадгалаарай.',
    supportPrefix: 'Тусламж:',
  },
  en: {
    tagline: 'Travel eSIMs for Mongolian travellers. Install with a QR code and get online as soon as you land.',
    help: 'Help',
    compatibility: 'Does my phone support eSIM?',
    guide: 'Install guide',
    myEsim: 'Data balance & top-up',
    terms: 'Terms & refund policy',
    contact: 'Contact',
    keepOrderCode: 'Keep your order number.',
    supportPrefix: 'Support:',
  },
});

const footerLink = 'flex min-h-11 items-center hover:text-ink sm:min-h-0 sm:py-1';

export async function ShopFooter() {
  const t = messages[await getLocale()];
  return (
    <footer className="border-t border-[#e9ede6] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr] sm:px-8">
        <div>
          <Link href="/" className="inline-flex min-h-11 items-center text-lg font-bold tracking-tight text-ink">
            holbo<span className="text-accent">.</span>
          </Link>
          <p className="mt-1 max-w-xs leading-6 text-muted">{t.tagline}</p>
        </div>
        <nav aria-label={t.help} className="flex flex-col text-ink-soft sm:gap-1">
          <p className="mb-1 font-bold text-ink">{t.help}</p>
          <Link href="/compatibility" className={footerLink}>{t.compatibility}</Link>
          <Link href="/guide" className={footerLink}>{t.guide}</Link>
          <Link href="/my-esim" className={footerLink}>{t.myEsim}</Link>
          <Link href="/terms" className={footerLink}>{t.terms}</Link>
        </nav>
        <div className="flex flex-col text-ink-soft sm:gap-1">
          <p className="mb-1 font-bold text-ink">{t.contact}</p>
          {env.SUPPORT_PHONE && (
            <a href={`tel:${env.SUPPORT_PHONE}`} className={footerLink}>
              {formatMongolianPhone(env.SUPPORT_PHONE)}
            </a>
          )}
          {env.SUPPORT_EMAIL && (
            <a href={`mailto:${env.SUPPORT_EMAIL}`} className={footerLink}>
              {env.SUPPORT_EMAIL}
            </a>
          )}
          {!env.SUPPORT_PHONE && !env.SUPPORT_EMAIL && <p className="text-muted">{t.keepOrderCode}</p>}
        </div>
      </div>
      <p className="border-t border-[#f0f2ed] px-4 py-4 text-center text-xs text-faint">
        © {new Date().getFullYear()} Holbo
      </p>
    </footer>
  );
}

export async function SupportLine({ className = '' }: { className?: string }) {
  if (!env.SUPPORT_PHONE && !env.SUPPORT_EMAIL) return null;
  const t = messages[await getLocale()];
  return (
    <p className={`text-sm text-muted ${className}`}>
      {t.supportPrefix}{' '}
      {env.SUPPORT_PHONE && (
        <a className="font-semibold text-ink underline" href={`tel:${env.SUPPORT_PHONE}`}>
          {formatMongolianPhone(env.SUPPORT_PHONE)}
        </a>
      )}
      {env.SUPPORT_PHONE && env.SUPPORT_EMAIL && ' · '}
      {env.SUPPORT_EMAIL && (
        <a className="font-semibold text-ink underline" href={`mailto:${env.SUPPORT_EMAIL}`}>
          {env.SUPPORT_EMAIL}
        </a>
      )}
    </p>
  );
}
