import Link from 'next/link';
import { env } from '@/lib/env';
import { formatMongolianPhone } from '@/lib/phone';

export function ShopFooter() {
  return (
    <footer className="border-t border-[#e9ede6] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr] sm:px-8">
        <div>
          <Link href="/" className="text-lg font-bold tracking-tight text-ink">
            holbo<span className="text-accent">.</span>
          </Link>
          <p className="mt-2 max-w-xs leading-6 text-muted">
            Монгол аялагчдад зориулсан аяллын eSIM. QR кодоор суулгаад, очсон
            даруйдаа интернеттэй.
          </p>
        </div>
        <nav aria-label="Тусламж" className="flex flex-col gap-2 text-ink-soft">
          <p className="font-bold text-ink">Тусламж</p>
          <Link href="/compatibility" className="hover:text-ink">Утас eSIM дэмждэг эсэх</Link>
          <Link href="/guide" className="hover:text-ink">Суулгах заавар</Link>
          <Link href="/my-esim" className="hover:text-ink">Дата үлдэгдэл, цэнэглэх</Link>
          <Link href="/terms" className="hover:text-ink">Үйлчилгээ ба буцаалтын нөхцөл</Link>
        </nav>
        <div className="flex flex-col gap-2 text-ink-soft">
          <p className="font-bold text-ink">Холбоо барих</p>
          {env.SUPPORT_PHONE && (
            <a href={`tel:${env.SUPPORT_PHONE}`} className="hover:text-ink">
              {formatMongolianPhone(env.SUPPORT_PHONE)}
            </a>
          )}
          {env.SUPPORT_EMAIL && (
            <a href={`mailto:${env.SUPPORT_EMAIL}`} className="hover:text-ink">
              {env.SUPPORT_EMAIL}
            </a>
          )}
          {!env.SUPPORT_PHONE && !env.SUPPORT_EMAIL && (
            <p className="text-muted">Захиалгын дугаараа хадгалаарай.</p>
          )}
        </div>
      </div>
      <p className="border-t border-[#f0f2ed] px-4 py-4 text-center text-xs text-faint">
        © {new Date().getFullYear()} Holbo
      </p>
    </footer>
  );
}

export function SupportLine({ className = '' }: { className?: string }) {
  if (!env.SUPPORT_PHONE && !env.SUPPORT_EMAIL) return null;
  return (
    <p className={`text-sm text-muted ${className}`}>
      Тусламж:{' '}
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
