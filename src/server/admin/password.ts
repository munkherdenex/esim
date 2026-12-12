import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const N = 32768;
const R = 8;
const P = 1;
const KEY_LENGTH = 32;

function deriveKey(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLength: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      // scrypt needs ~128 * N * r bytes; Node's default limit is 32 MiB.
      { N: n, r, p, maxmem: 256 * n * r },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

/** Format: scrypt:N:r:p:<salt base64url>:<hash base64url> */
export async function hashAdminPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, N, R, P, KEY_LENGTH);
  return [
    'scrypt',
    N,
    R,
    P,
    salt.toString('base64url'),
    key.toString('base64url'),
  ].join(':');
}

export async function verifyAdminPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const [scheme, n, r, p, saltValue, hashValue] = storedHash.split(':');
  if (scheme !== 'scrypt' || !saltValue || !hashValue) return false;

  const params = [n, r, p].map(Number);
  if (
    params.some((value) => !Number.isSafeInteger(value) || value <= 0) ||
    params[0] > 2 ** 20
  ) {
    return false;
  }

  const expected = Buffer.from(hashValue, 'base64url');
  const actual = await deriveKey(
    password,
    Buffer.from(saltValue, 'base64url'),
    params[0],
    params[1],
    params[2],
    expected.length,
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
