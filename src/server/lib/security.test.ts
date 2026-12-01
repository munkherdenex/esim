import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from '@/server/admin/password';
import { webhookEnvelopeSchema } from '@/server/esim/webhook';
import {
  createPublicOrderCode,
  matchesAccessToken,
  hashAccessToken,
  normalizePublicOrderCode,
} from '@/server/orders/token';
import { createSignedToken, readSignedToken, signValue, verifySignedValue } from './signing';

afterEach(() => {
  vi.useRealTimers();
});

describe('signed values and tokens', () => {
  it('verifies only the same purpose and value', () => {
    const signature = signValue('qpay-callback', 'order-1');
    expect(verifySignedValue('qpay-callback', 'order-1', signature)).toBe(true);
    expect(verifySignedValue('qpay-callback', 'order-2', signature)).toBe(false);
    expect(verifySignedValue('other-purpose', 'order-1', signature)).toBe(false);
    expect(verifySignedValue('qpay-callback', 'order-1', '')).toBe(false);
  });

  it('round-trips an expiring token and rejects tampering and expiry', () => {
    vi.useFakeTimers();
    const token = createSignedToken('my-esim', { orderId: 'abc' }, 60);
    expect(readSignedToken<{ orderId: string }>('my-esim', token)?.orderId).toBe('abc');

    const [body, signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ orderId: 'other', exp: 9_999_999_999 })).toString('base64url');
    expect(readSignedToken('my-esim', `${forged}.${signature}`)).toBeUndefined();
    expect(readSignedToken('admin', token)).toBeUndefined();
    expect(readSignedToken('my-esim', `${body}.${signature}.x`)).toBeUndefined();

    vi.advanceTimersByTime(61_000);
    expect(readSignedToken('my-esim', token)).toBeUndefined();
  });
});

describe('order codes and access tokens', () => {
  it('creates readable codes that normalize back to themselves', () => {
    for (let index = 0; index < 50; index += 1) {
      const code = createPublicOrderCode();
      expect(code).toMatch(/^HB-[2-9A-HJ-NP-Z]{8}$/);
      expect(normalizePublicOrderCode(code)).toBe(code);
      expect(normalizePublicOrderCode(code.toLowerCase().replace('-', ' '))).toBe(code);
    }
    expect(normalizePublicOrderCode('HB0123456789')).toBe('HB0123456789');
    expect(normalizePublicOrderCode('nope')).toBeUndefined();
  });

  it('matches tokens against their stored hash only', () => {
    const token = 'a'.repeat(64);
    expect(matchesAccessToken(token, hashAccessToken(token))).toBe(true);
    expect(matchesAccessToken('b'.repeat(64), hashAccessToken(token))).toBe(false);
  });
});

describe('admin password hashing', () => {
  it('verifies the right password, rejects others, and avoids $ in the encoding', async () => {
    const encoded = await hashPassword('correct horse battery');
    expect(encoded).not.toContain('$');
    await expect(verifyPassword('correct horse battery', encoded)).resolves.toBe(true);
    await expect(verifyPassword('wrong password!!', encoded)).resolves.toBe(false);
    await expect(verifyPassword('x', 'garbage')).resolves.toBe(false);
  });
});

describe('eSIM Access webhook envelope', () => {
  it('accepts the documented ORDER_STATUS payload', () => {
    const parsed = webhookEnvelopeSchema.parse({
      notifyType: 'ORDER_STATUS',
      notifyId: '447602ac1e5c4bb4980f786b0c2934d6',
      eventGenerateTime: '2026-04-22T17:16:34Z',
      content: {
        orderNo: 'B26042217160011',
        orderStatus: 'GOT_RESOURCE',
        transactionId: 'holbo-1',
      },
    });
    expect(parsed.content.orderNo).toBe('B26042217160011');
  });

  it('rejects a payload without notifyType', () => {
    expect(webhookEnvelopeSchema.safeParse({ content: {} }).success).toBe(false);
  });
});
