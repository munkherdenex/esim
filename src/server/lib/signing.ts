import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';

function hmac(purpose: string, value: string, secret = env.APP_SECRET): Buffer {
  return createHmac('sha256', secret).update(`${purpose}\n${value}`).digest();
}

/** Deterministic signature for a value, scoped to a purpose (e.g. "qpay-callback"). */
export function signValue(purpose: string, value: string, secret?: string): string {
  return hmac(purpose, value, secret).toString('base64url');
}

export function verifySignedValue(
  purpose: string,
  value: string,
  signature: string,
  secret?: string,
): boolean {
  const expected = hmac(purpose, value, secret);
  let provided: Buffer;
  try {
    provided = Buffer.from(signature, 'base64url');
  } catch {
    return false;
  }
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

/**
 * Compact expiring token: base64url(JSON payload) + "." + signature.
 * Used for short-lived cookies; never put secrets in the payload (it is readable).
 */
export function createSignedToken<T extends object>(
  purpose: string,
  payload: T,
  ttlSeconds: number,
  secret?: string,
): string {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }),
  ).toString('base64url');
  return `${body}.${signValue(purpose, body, secret)}`;
}

export function readSignedToken<T extends object>(
  purpose: string,
  token: string | undefined,
  secret?: string,
): T | undefined {
  if (!token) return undefined;
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return undefined;
  if (!verifySignedValue(purpose, body, signature, secret)) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & {
      exp?: unknown;
    };
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) {
      return undefined;
    }
    return payload;
  } catch {
    return undefined;
  }
}
