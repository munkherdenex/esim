import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { env } from '@/lib/env';

export const ADMIN_COOKIE = 'holbo_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function isAdminConfigured(): boolean {
  return Boolean(
    env.ADMIN_USERNAME && env.ADMIN_PASSWORD_HASH && env.ADMIN_SESSION_SECRET,
  );
}

function sign(expiresAt: number): string {
  // Including the password hash invalidates all sessions when the password changes.
  return createHmac('sha256', env.ADMIN_SESSION_SECRET ?? '')
    .update(`${env.ADMIN_USERNAME}|${expiresAt}|${env.ADMIN_PASSWORD_HASH}`)
    .digest('base64url');
}

export function createSessionValue(): { value: string; expires: Date } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  return { value: `${expiresAt}.${sign(expiresAt)}`, expires: new Date(expiresAt) };
}

function isValidSession(value: string | undefined): boolean {
  if (!value || !isAdminConfigured()) return false;
  const [expiresValue, signature] = value.split('.');
  const expiresAt = Number(expiresValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Date.now() || !signature) {
    return false;
  }
  const expected = Buffer.from(sign(expiresAt));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function hasAdminSession(): Promise<boolean> {
  const cookieStore = await cookies();
  return isValidSession(cookieStore.get(ADMIN_COOKIE)?.value);
}

/**
 * Call at the top of every admin page AND every admin server action.
 * Rendering a form only on an authenticated page is not a security boundary.
 */
export async function requireAdmin(): Promise<void> {
  if (!isAdminConfigured()) notFound();
  if (!(await hasAdminSession())) redirect('/admin/login');
}

export const adminCookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: env.NODE_ENV === 'production',
  path: '/admin',
};
