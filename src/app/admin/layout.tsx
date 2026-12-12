import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Holbo Admin',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-screen bg-[#f6f7f4] text-[#173b33]">{children}</div>;
}
