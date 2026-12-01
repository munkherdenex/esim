import { lt } from 'drizzle-orm';
import type PgBoss from 'pg-boss';
import { z } from 'zod';
import { db } from '@/db';
import { apiRateLimits, providerWebhookEvents } from '@/db/schema';
import { getEsimProvider } from '@/server/esim';
import { syncPackages } from '@/server/packages/sync-packages';
import {
  getPricingConfig,
  SETTING_KEYS,
  writeSetting,
} from '@/server/pricing/get-pricing-config';
import {
  expirePendingInvoices,
  sweepPendingPayments,
  verifyOrderPayment,
  type VerificationSource,
} from '@/server/orders/verify-payment';
import {
  processFulfillment,
  reconcileFulfillments,
} from '@/server/orders/fulfill-order';
import {
  reconcileDeliveryEmails,
  sendOrderDeliveryEmail,
} from '@/server/notifications/send-order-delivery-email';
import { QUEUES } from './queues';

const orderJobSchema = z.object({ orderId: z.string().uuid() });
const verifyJobSchema = orderJobSchema.extend({
  source: z
    .enum(['callback', 'customer', 'sweep', 'expiry', 'admin', 'mock'])
    .default('callback'),
});

const TZ = 'Asia/Ulaanbaatar';

/** Runs a handler for each job in the batch; a throw makes pg-boss retry it. */
function each<T>(
  schema: z.ZodType<T>,
  handler: (data: T) => Promise<unknown>,
): PgBoss.WorkHandler<unknown> {
  return async (jobs) => {
    for (const job of jobs) {
      const parsed = schema.safeParse(job.data);
      if (!parsed.success) {
        console.error(`Dropping job ${job.id} with invalid data`, parsed.error.issues);
        continue;
      }
      await handler(parsed.data);
    }
  };
}

function cron(task: () => Promise<unknown>, label: string): PgBoss.WorkHandler<unknown> {
  return async () => {
    const result = await task();
    if (typeof result === 'number' && result > 0) console.info(`${label}: ${result}`);
  };
}

export async function checkProviderBalance(): Promise<number> {
  const balanceUsd = await getEsimProvider().getBalanceUsd();
  await writeSetting(SETTING_KEYS.providerBalance, {
    balanceUsd,
    checkedAt: new Date().toISOString(),
  });
  return balanceUsd;
}

async function cleanup(): Promise<number> {
  const ninetyDaysAgo = new Date(Date.now() - 90 * 86_400_000);
  const dayAgo = new Date(Date.now() - 86_400_000);
  const webhooks = await db
    .delete(providerWebhookEvents)
    .where(lt(providerWebhookEvents.receivedAt, ninetyDaysAgo))
    .returning({ id: providerWebhookEvents.id });
  await db.delete(apiRateLimits).where(lt(apiRateLimits.windowStartedAt, dayAgo));
  return webhooks.length;
}

export async function registerWorkers(boss: PgBoss): Promise<void> {
  const concurrent = { batchSize: 1, pollingIntervalSeconds: 2 };

  // Several fulfillment/verification workers so one slow provider call does not block others.
  for (let index = 0; index < 3; index += 1) {
    await boss.work(
      QUEUES.verifyPayment,
      concurrent,
      each(verifyJobSchema, (data) =>
        verifyOrderPayment(data.orderId, data.source as VerificationSource),
      ),
    );
    await boss.work(
      QUEUES.fulfillOrder,
      concurrent,
      each(orderJobSchema, (data) => processFulfillment(data.orderId)),
    );
  }
  await boss.work(
    QUEUES.deliveryEmail,
    concurrent,
    each(orderJobSchema, (data) => sendOrderDeliveryEmail(data.orderId)),
  );

  await boss.work(QUEUES.sweepPendingPayments, cron(sweepPendingPayments, 'Payment checks queued'));
  await boss.work(QUEUES.expireInvoices, cron(expirePendingInvoices, 'Invoices expired'));
  await boss.work(
    QUEUES.reconcileFulfillments,
    cron(async () => {
      const fulfillments = await reconcileFulfillments();
      const emails = await reconcileDeliveryEmails();
      const cleaned = await cleanup();
      return fulfillments + emails + cleaned;
    }, 'Reconciled items'),
  );
  await boss.work(
    QUEUES.packageSync,
    cron(async () => {
      const summary = await syncPackages(getEsimProvider(), await getPricingConfig());
      console.info('Package sync finished', summary);
    }, 'Package sync'),
  );
  await boss.work(QUEUES.balanceCheck, cron(checkProviderBalance, 'Provider balance USD'));

  await boss.schedule(QUEUES.expireInvoices, '* * * * *', {}, { tz: TZ });
  await boss.schedule(QUEUES.reconcileFulfillments, '* * * * *', {}, { tz: TZ });
  await boss.schedule(QUEUES.sweepPendingPayments, '*/2 * * * *', {}, { tz: TZ });
  await boss.schedule(QUEUES.balanceCheck, '7 * * * *', {}, { tz: TZ });
  // 04:00 Ulaanbaatar time, when traffic is lowest.
  await boss.schedule(QUEUES.packageSync, '0 4 * * *', {}, { tz: TZ });
}
