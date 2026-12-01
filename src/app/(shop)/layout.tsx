import { ShopFooter } from '@/components/shop-footer';
import { ShopHeader } from '@/components/shop-header';

// Footer contact details and URLs come from runtime env, so never prerender at build time.
export const dynamic = 'force-dynamic';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <ShopHeader />
      <main className="flex-1">{children}</main>
      <ShopFooter />
    </div>
  );
}
