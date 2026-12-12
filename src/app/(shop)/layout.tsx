import { ShopFooter } from '@/components/shop-footer';
import { ShopHeader } from '@/components/shop-header';
import { LocaleProvider } from '@/i18n/locale-provider';
import { getLocale } from '@/i18n/server';

// Footer contact details, URLs and the language cookie are read at request time.
export const dynamic = 'force-dynamic';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <LocaleProvider locale={locale}>
      <div className="flex min-h-dvh flex-col bg-canvas text-ink">
        <ShopHeader />
        <main className="flex-1">{children}</main>
        <ShopFooter />
      </div>
    </LocaleProvider>
  );
}
