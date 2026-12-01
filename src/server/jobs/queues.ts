import type PgBoss from 'pg-boss';

/**
 * Every pg-boss queue the app uses. pg-boss v10 silently drops `send()` calls
 * to queues that were never created and `schedule()` throws, so both the web
 * process and the worker call `ensureQueues()` before touching the queue.
 */
export const QUEUES = {
  verifyPayment: 'verify-qpay-payment',
  sweepPendingPayments: 'sweep-pending-payments',
  expireInvoices: 'expire-pending-invoices',
  fulfillOrder: 'fulfill-esim-order',
  reconcileFulfillments: 'reconcile-esim-fulfillments',
  deliveryEmail: 'send-delivery-email',
  packageSync: 'sync-esim-packages',
  balanceCheck: 'check-esim-balance',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

const queueOptions: Record<QueueName, Omit<PgBoss.Queue, 'name'>> = {
  [QUEUES.verifyPayment]: {
    retryLimit: 4,
    retryDelay: 10,
    retryBackoff: true,
    expireInSeconds: 60,
  },
  [QUEUES.sweepPendingPayments]: { retryLimit: 0, expireInSeconds: 120 },
  [QUEUES.expireInvoices]: { retryLimit: 0, expireInSeconds: 120 },
  // Allocation is asynchronous (~30s). 10s, 20s, 40s … backoff covers ~3h,
  // while the fulfillment deadline in fulfill-order.ts decides when to give up.
  [QUEUES.fulfillOrder]: {
    retryLimit: 10,
    retryDelay: 10,
    retryBackoff: true,
    expireInSeconds: 120,
  },
  [QUEUES.reconcileFulfillments]: { retryLimit: 0, expireInSeconds: 120 },
  [QUEUES.deliveryEmail]: {
    retryLimit: 8,
    retryDelay: 30,
    retryBackoff: true,
    expireInSeconds: 60,
  },
  [QUEUES.packageSync]: {
    retryLimit: 2,
    retryDelay: 300,
    expireInSeconds: 600,
  },
  [QUEUES.balanceCheck]: { retryLimit: 0, expireInSeconds: 60 },
};

export async function ensureQueues(boss: PgBoss): Promise<void> {
  for (const [name, options] of Object.entries(queueOptions)) {
    // create_queue is INSERT … ON CONFLICT DO NOTHING, so this is idempotent.
    await boss.createQueue(name, { name, ...options });
  }
}
