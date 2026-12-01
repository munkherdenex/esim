import type { orderStatus } from '@/db/schema';

export type OrderStatus = (typeof orderStatus.enumValues)[number];

/**
 * PENDING_PAYMENT → PAID → PROVISIONING → DELIVERED
 *                          ↘ FAILED → PROVISIONING (admin retry) | REFUNDED (admin)
 * PENDING_PAYMENT → EXPIRED → PAID (only when QPay confirms a late payment)
 */
const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'EXPIRED'],
  EXPIRED: ['PAID'],
  PAID: ['PROVISIONING', 'FAILED'],
  PROVISIONING: ['DELIVERED', 'FAILED'],
  FAILED: ['PROVISIONING', 'REFUNDED'],
  DELIVERED: [],
  REFUNDED: [],
};

export function canTransitionOrder(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): boolean {
  return allowedTransitions[currentStatus].includes(nextStatus);
}

export function assertOrderTransition(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): void {
  if (!canTransitionOrder(currentStatus, nextStatus)) {
    throw new Error(
      `Invalid order status transition: ${currentStatus} → ${nextStatus}`,
    );
  }
}

/** Statuses an order can move to `nextStatus` from. */
export function sourcesFor(nextStatus: OrderStatus): OrderStatus[] {
  return (Object.keys(allowedTransitions) as OrderStatus[]).filter((status) =>
    allowedTransitions[status].includes(nextStatus),
  );
}

export const FINAL_STATUSES: readonly OrderStatus[] = ['DELIVERED', 'REFUNDED'];
export const AWAITING_FULFILLMENT: readonly OrderStatus[] = ['PAID', 'PROVISIONING'];
