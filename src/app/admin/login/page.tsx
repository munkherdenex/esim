import { notFound, redirect } from 'next/navigation';
import { hasAdminSession, isAdminConfigured } from '@/server/admin/session';
import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  if (!isAdminConfigured()) notFound();
  if (await hasAdminSession()) redirect('/admin');

  return (
    <main className="grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-sm rounded-2xl border border-[#e4eae1] bg-white p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b8c77]">
          holbo admin
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
