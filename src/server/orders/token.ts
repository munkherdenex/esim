import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

/** Order page tokens are 32 random bytes rendered as 64 hex characters. */
export const ACCESS_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

export function isWellFormedAccessToken(token: unknown): token is string {
  return typeof token === 'string' && ACCESS_TOKEN_PATTERN.test(token);
}

export function hashAccessToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function matchesAccessToken(token: string, expectedHash: string): boolean {
  const tokenHash = Buffer.from(hashAccessToken(token), 'hex');
  const storedHash = Buffer.from(expectedHash, 'hex');
  return (
    tokenHash.length === storedHash.length &&
    timingSafeEqual(tokenHash, storedHash)
  );
}

// No 0/O/1/I so codes are easy to read aloud and type from a phone.
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Short human-friendly public order code, e.g. HB-7K3M9Q2X (40 bits of entropy). */
export function createPublicOrderCode(): string {
  let code = '';
  for (let index = 0; index < 8; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return `HB-${code}`;
}

/** Accepts codes typed with or without the dash, in any case. */
export function normalizePublicOrderCode(input: string): string | undefined {
  const compact = input.trim().toUpperCase().replace(/[\s-]/g, '');
  if (/^HB[2-9A-HJ-NP-Z]{8}$/.test(compact)) return `HB-${compact.slice(2)}`;
  // Codes issued before the readable format: HB + 10 hex characters.
  if (/^HB[A-F0-9]{10}$/.test(compact)) return compact;
  return undefined;
}
