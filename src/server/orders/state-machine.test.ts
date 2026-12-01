import { describe, expect, it } from 'vitest';
import {
  assertOrderTransition,
  canTransitionOrder,
  sourcesFor,
} from './state-machine';
import { nextCheckDelaySeconds } from './fulfill-order';

describe('order state machine', () => {
  it.each([
    ['PENDING_PAYMENT', 'PAID'],
    ['PENDING_PAYMENT', 'EXPIRED'],
    ['EXPIRED', 'PAID'],
    ['PAID', 'PROVISIONING'],
    ['PAID', 'FAILED'],
    ['PROVISIONING', 'DELIVERED'],
    ['PROVISIONING', 'FAILED'],
    ['FAILED', 'PROVISIONING'],
    ['FAILED', 'REFUNDED'],
  ] as const)('allows %s → %s', (from, to) => {
    expect(canTransitionOrder(from, to)).toBe(true);
    expect(() => assertOrderTransition(from, to)).not.toThrow();
  });

  it.each([
    ['PENDING_PAYMENT', 'DELIVERED'],
    ['PENDING_PAYMENT', 'PROVISIONING'],
    ['PAID', 'DELIVERED'],
    ['PAID', 'EXPIRED'],
    ['DELIVERED', 'FAILED'],
    ['DELIVERED', 'REFUNDED'],
    ['EXPIRED', 'PROVISIONING'],
    ['FAILED', 'DELIVERED'],
    ['REFUNDED', 'PROVISIONING'],
  ] as const)('rejects %s → %s', (from, to) => {
    expect(canTransitionOrder(from, to)).toBe(false);
    expect(() => assertOrderTransition(from, to)).toThrow(
      `Invalid order status transition: ${from} → ${to}`,
    );
  });

  it('only reaches PAID from an unpaid invoice (never twice)', () => {
    expect(sourcesFor('PAID').sort()).toEqual(['EXPIRED', 'PENDING_PAYMENT']);
  });

  it('only delivers from PROVISIONING', () => {
    expect(sourcesFor('DELIVERED')).toEqual(['PROVISIONING']);
  });
});

describe('fulfillment backoff', () => {
  it('doubles from 10s and caps at 5 minutes', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 12].map(nextCheckDelaySeconds)).toEqual([
      10, 20, 40, 80, 160, 300, 300, 300,
    ]);
  });
});
