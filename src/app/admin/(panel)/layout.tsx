import Link from 'next/link';
import { requireAdmin } from '@/server/admin/session';
import { env } from '@/lib/env';
import { logoutAction } from '../actions';

export const dynamic = 'force-dynamic';

const links = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/packages', label: 'Packages & pricing' },
];

export default async function AdminPanelLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();
  const mockMode = env.QPAY_PROVIDER === 'mock' || env.ESIM_PROVIDER === 'mock';

  return (
    <>
      <header className="border-b border-[#e4eae1] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <Link href="/admin" className="font-bold tracking-tight">
            holbo<span className="text-[#ef8b57]">.</span> admin
          </Link>
          <nav className="flex flex-wrap gap-4 text-sm font-semibold text-[#53665d]">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-[#173b33]">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/" className="text-sm text-[#718078] hover:text-[#173b33]">
              View store ↗
            </Link>
            <form action={logoutAction}>
              <button className="rounded-full border border-[#dfe5dc] px-3 py-1.5 text-sm font-semibold hover:border-[#173b33]">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      {mockMode && (
        <div className="bg-[#fff8ed] px-5 py-2 text-center text-xs font-semibold text-[#785e32]">
          Test mode: QPay = {env.QPAY_PROVIDER}, eSIM provider = {env.ESIM_PROVIDER}. No real money or
          real eSIMs.
        </div>
      )}
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
