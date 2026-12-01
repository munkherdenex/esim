import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { orderEvents, orders } from '@/db/schema';
import {
  assertOrderTransition,
  sourcesFor,
  type OrderStatus,
} from './state-machine';

type Database = typeof db;
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type Executor = Database | Transaction;

const SECRET_KEYS = /token|secret|password|activation|lpa|qr_?image|authorization/i;

/** Drops values that must never land in the audit log. */
export function redact(details: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(details).map(([key, value]) => [
      key,
      SECRET_KEYS.test(key)
        ? '[redacted]'
        : typeof value === 'string' && value.length > 1000
          ? `${value.slice(0, 1000)}…`
          : value,
    ]),
  );
}

export async function logOrderEvent(
  executor: Executor,
  orderId: string,
  type: string,
  message: string,
  details?: Record<string, unknown>,
): Promise<void> {
  await executor.insert(orderEvents).values({
    orderId,
    type,
    message,
    details: details ? redact(details) : null,
  });
}

export function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 1000);
}

/**
 * Atomically moves an order to `to` if (and only if) its current status is a
 * valid source for that transition, then records a STATUS_CHANGED event in the
 * same transaction. Returns the previous status, or undefined when the order
 * was not in a valid source status (another worker got there first).
 */
export async function transitionOrder(
  transaction: Transaction,
  input: {
    orderId: string;
    to: OrderStatus;
    from?: readonly OrderStatus[];
    set?: Partial<typeof orders.$inferInsert>;
    where?: SQL;
    details?: Record<string, unknown>;
    message?: string;
  },
): Promise<OrderStatus | undefined> {
  const allowedSources = sourcesFor(input.to).filter(
    (status) => !input.from || input.from.includes(status),
  );
  if (allowedSources.length === 0) {
    throw new Error(`No valid source status for transition to ${input.to}`);
  }

  const [current] = await transaction
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, input.orderId))
    .for('update')
    .limit(1);
  if (!current || !allowedSources.includes(current.status)) return undefined;
  assertOrderTransition(current.status, input.to);

  const now = new Date();
  const [updated] = await transaction
    .update(orders)
    .set({ ...input.set, status: input.to, updatedAt: now })
    .where(
      and(
        eq(orders.id, input.orderId),
        inArray(orders.status, allowedSources),
        input.where,
      ),
    )
    .returning({ id: orders.id });
  if (!updated) return undefined;

  await logOrderEvent(
    transaction,
    input.orderId,
    'STATUS_CHANGED',
    input.message ?? `${current.status} → ${input.to}`,
    { from: current.status, to: input.to, ...input.details },
  );
  return current.status;
}
