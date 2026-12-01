import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { env, isAdminConfigured } from '@/lib/env';
import { createSignedToken, readSignedToken } from '@/server/lib/signing';

export const ADMIN_COOKIE = 'holbo_admin';
const ADMIN_PURPOSE = 'admin-session';
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60;

/**
 * Signing with the password hash mixed in means changing ADMIN_PASSWORD_HASH
 * invalidates every existing admin session.
 */
function sessionSecret(): string {
  return `${env.APP_SECRET}:${env.ADMIN_PASSWORD_HASH ?? ''}`;
}

export function createAdminSessionToken(username: string): string {
  return createSignedToken(ADMIN_PURPOSE, { username }, ADMIN_SESSION_SECONDS, sessionSecret());
}

export async function getAdminSession(): Promise<{ username: string } | undefined> {
  if (!isAdminConfigured) return undefined;
  const store = await cookies();
  const session = readSignedToken<{ username: string }>(
    ADMIN_PURPOSE,
    store.get(ADMIN_COOKIE)?.value,
    sessionSecret(),
  );
  if (!session || session.username !== env.ADMIN_USERNAME) return undefined;
  return { username: session.username };
}

/** Call at the top of every admin page and server action. */
export async function requireAdmin(): Promise<{ username: string }> {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  return session;
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: env.APP_URL.startsWith('https://'),
    sameSite: 'strict' as const,
    path: '/admin',
    maxAge: ADMIN_SESSION_SECONDS,
  };
}
