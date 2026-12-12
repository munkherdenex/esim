import Link from 'next/link';
import { env } from '@/lib/env';
import { requireAdmin } from '@/server/admin/session';
import { logoutAction } from '../actions';
import { AdminNav } from '../_components/admin-nav';

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  // Defence in depth only: every page and server action also calls requireAdmin().
  const { username } = await requireAdmin();
  const mockProviders = env.ESIM_PROVIDER === 'mock' || env.QPAY_PROVIDER === 'mock';

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-center gap-4">
              <Link href="/admin" className="shrink-0 text-base font-semibold tracking-tight">
                holbo<span className="text-orange-500">.</span> admin
              </Link>
              <div className="hidden min-w-0 sm:block">
                <AdminNav />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 text-sm text-slate-500">
              <span className="hidden sm:inline">{username}</span>
              <form action={logoutAction}>
                <button type="submit" className="min-h-10 rounded-md px-3 text-slate-600 hover:bg-slate-100">
                  Log out
                </button>
              </form>
            </div>
          </div>
          {/* Phones: the nav gets its own row and scrolls sideways if needed. */}
          <div className="-mx-4 px-4 pb-2 sm:hidden">
            <AdminNav />
          </div>
        </div>
        {mockProviders && (
          <div className="bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">
            Mock providers active (eSIM: {env.ESIM_PROVIDER}, payments: {env.QPAY_PROVIDER}) — no real money or eSIMs.
          </div>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </>
  );
}
