import PgBoss from 'pg-boss';
import { env } from '@/lib/env';
import { ensureQueues, QUEUES, type QueueName } from './queues';

// Kept on globalThis so Next.js dev hot reloads reuse the same client.
const globalForBoss = globalThis as unknown as { holboBoss?: Promise<PgBoss> };
let bossPromise: Promise<PgBoss> | undefined = globalForBoss.holboBoss;

/**
 * The worker registers its own fully-featured instance; everything else
 * (Next.js route handlers, CLI scripts) lazily starts a send-only client that
 * does not run maintenance or cron scheduling.
 */
export function setSharedBoss(boss: PgBoss): void {
  bossPromise = Promise.resolve(boss);
}

async function getBoss(): Promise<PgBoss> {
  bossPromise ??= (async () => {
    const boss = new PgBoss({
      connectionString: env.DATABASE_URL,
      max: 3,
      supervise: false,
      schedule: false,
    });
    boss.on('error', (error) => console.error('pg-boss client error:', error));
    await boss.start();
    await ensureQueues(boss);
    return boss;
  })().catch((error: unknown) => {
    bossPromise = undefined;
    globalForBoss.holboBoss = undefined;
    throw error;
  });
  globalForBoss.holboBoss = bossPromise;
  return bossPromise;
}

async function send(
  name: QueueName,
  data: Record<string, unknown>,
  options: PgBoss.SendOptions = {},
): Promise<string | null> {
  const boss = await getBoss();
  return boss.send(name, data, options);
}

/** Throttled per order so a burst of QPay callbacks only triggers one check. */
export function enqueueVerifyPayment(orderId: string, source: string) {
  return send(
    QUEUES.verifyPayment,
    { orderId, source },
    { singletonKey: orderId, singletonSeconds: 10 },
  );
}

/**
 * Immediate sends are throttled per order (callbacks, webhooks, sweeps can
 * all fire together). Delayed follow-ups scheduled by the fulfillment job
 * itself are not throttled; the order's fulfillment lease prevents overlap.
 */
export function enqueueFulfillment(
  orderId: string,
  options: { delaySeconds?: number } = {},
) {
  return send(
    QUEUES.fulfillOrder,
    { orderId },
    options.delaySeconds
      ? { startAfter: options.delaySeconds }
      : { singletonKey: orderId, singletonSeconds: 15 },
  );
}

export function enqueueDeliveryEmail(orderId: string) {
  return send(
    QUEUES.deliveryEmail,
    { orderId },
    { singletonKey: orderId, singletonMinutes: 10 },
  );
}

export function enqueuePackageSync() {
  return send(
    QUEUES.packageSync,
    { source: 'manual' },
    { singletonKey: 'manual', singletonSeconds: 60 },
  );
}

export function enqueueBalanceCheck() {
  return send(
    QUEUES.balanceCheck,
    { source: 'manual' },
    { singletonKey: 'manual', singletonSeconds: 30 },
  );
}
