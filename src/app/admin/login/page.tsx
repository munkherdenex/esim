import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdminConfigured } from '@/lib/env';
import { getAdminSession } from '@/server/admin/session';
import { LoginForm } from '../_components/login-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect('/admin');

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">
          holbo<span className="text-orange-500">.</span> admin
        </h1>
        <p className="mb-5 mt-1 text-sm text-slate-500">Sign in to manage orders and packages.</p>
        {isAdminConfigured ? (
          <LoginForm />
        ) : (
          <div className="space-y-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">Admin login is not configured.</p>
            <p>
              Run <code className="rounded bg-amber-100 px-1">npm run admin:hash-password</code>, then set{' '}
              <code className="rounded bg-amber-100 px-1">ADMIN_USERNAME</code> and{' '}
              <code className="rounded bg-amber-100 px-1">ADMIN_PASSWORD_HASH</code> in the environment and restart the
              web service.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
