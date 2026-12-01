import { and, asc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { env } from '@/lib/env';
import {
  classifyProviderError,
  getEsimProvider,
  usdToProviderUnits,
  type EsimProfile,
} from '@/server/esim';
import { enqueueDeliveryEmail, enqueueFulfillment } from '@/server/jobs/client';
import { errorMessage, logOrderEvent, transitionOrder } from './events';
import { AWAITING_FULFILLMENT } from './state-machine';

/** Give up and hand the order to an admin after this long without a profile. */
export const FULFILLMENT_DEADLINE_MS = 30 * 60 * 1000;
const LEASE_MS = 90 * 1000;
/** Marker stored in provider_order_no while a top-up call is in flight. */
const TOPUP_IN_FLIGHT = 'TOPUP:IN_FLIGHT';

export type FulfillmentOutcome =
  | 'delivered'
  | 'pending'
  | 'failed'
  | 'skipped';

type ClaimedOrder = NonNullable<Awaited<ReturnType<typeof claimOrder>>>;

/** Exponential backoff between allocation checks: 10s, 20s, 40s … capped at 5 min. */
export function nextCheckDelaySeconds(attempt: number): number {
  return Math.min(10 * 2 ** Math.max(0, attempt - 1), 300);
}

async function claimOrder(orderId: string) {
  const now = new Date();
  const [claimed] = await db
    .update(orders)
    .set({
      fulfillmentLeaseUntil: new Date(now.getTime() + LEASE_MS),
      fulfillmentAttempts: sql`${orders.fulfillmentAttempts} + 1`,
    })
    .where(
      and(
        eq(orders.id, orderId),
        inArray(orders.status, [...AWAITING_FULFILLMENT]),
        or(isNull(orders.fulfillmentLeaseUntil), lt(orders.fulfillmentLeaseUntil, now)),
      ),
    )
    .returning({
      id: orders.id,
      kind: orders.kind,
      status: orders.status,
      parentOrderId: orders.parentOrderId,
      packageId: orders.packageId,
      providerTransactionId: orders.providerTransactionId,
      providerOrderNo: orders.providerOrderNo,
      customerEmail: orders.customerEmail,
      fulfillmentAttempts: orders.fulfillmentAttempts,
      fulfillmentStartedAt: orders.fulfillmentStartedAt,
      paidAt: orders.paidAt,
    });
  return claimed;
}

async function releaseLease(orderId: string) {
  await db
    .update(orders)
    .set({ fulfillmentLeaseUntil: null })
    .where(eq(orders.id, orderId));
}

/**
 * One fulfillment step for a paid order. Never throws for expected provider
 * states: it returns `pending` and schedules its own follow-up, or `failed`
 * after moving the order to FAILED for an admin. Unexpected errors propagate
 * so pg-boss retries the job.
 */
export async function processFulfillment(orderId: string): Promise<FulfillmentOutcome> {
  if (env.NODE_ENV === 'production' && env.ESIM_PROVIDER === 'mock' && !env.ALLOW_MOCK_PROVIDERS) {
    throw new Error('Mock eSIM fulfillment is disabled in production');
  }

  const order = await claimOrder(orderId);
  if (!order) return 'skipped';

  try {
    if (order.status === 'PAID') {
      await db.transaction((transaction) =>
        transitionOrder(transaction, {
          orderId,
          to: 'PROVISIONING',
          from: ['PAID'],
          set: { fulfillmentStartedAt: order.fulfillmentStartedAt ?? order.paidAt ?? new Date() },
        }),
      );
    }

    const outcome =
      order.kind === 'TOPUP' ? await fulfillTopUp(order) : await fulfillNewEsim(order);

    if (outcome === 'pending') {
      const startedAt = order.fulfillmentStartedAt ?? order.paidAt ?? new Date();
      if (Date.now() - startedAt.getTime() > FULFILLMENT_DEADLINE_MS) {
        await failFulfillment(
          orderId,
          'eSIM profile was not allocated within 30 minutes',
        );
        return 'failed';
      }
      await enqueueFulfillment(orderId, {
        delaySeconds: nextCheckDelaySeconds(order.fulfillmentAttempts),
      });
    }
    return outcome;
  } finally {
    await releaseLease(orderId);
  }
}

async function getPackage(packageId: string) {
  const [item] = await db
    .select({
      providerPackageCode: packages.providerPackageCode,
      costUsd: packages.costUsd,
    })
    .from(packages)
    .where(eq(packages.id, packageId))
    .limit(1);
  if (!item) throw new Error(`Package ${packageId} not found`);
  return item;
}

async function handleProviderError(
  orderId: string,
  step: string,
  error: unknown,
): Promise<FulfillmentOutcome> {
  const kind = classifyProviderError(error);
  await logOrderEvent(db, orderId, 'ESIM_PROVIDER_ERROR', `eSIM Access ${step} failed (${kind})`, {
    step,
    kind,
    error: errorMessage(error),
  });
  if (kind === 'transient') return 'pending';
  await failFulfillment(
    orderId,
    kind === 'ambiguous'
      ? `${step} outcome unknown: ${errorMessage(error)}. Check the eSIM Access console before retrying.`
      : `${step} rejected: ${errorMessage(error)}`,
  );
  return 'failed';
}

async function fulfillNewEsim(order: ClaimedOrder): Promise<FulfillmentOutcome> {
  const provider = getEsimProvider();
  let providerOrderNo = order.providerOrderNo;

  if (!providerOrderNo) {
    const item = await getPackage(order.packageId);
    const expectedPriceUnits = usdToProviderUnits(item.costUsd);
    await logOrderEvent(db, order.id, 'ESIM_ORDER_REQUESTED', 'eSIM Access profile order requested', {
      endpoint: 'POST /api/v1/open/esim/order',
      transactionId: order.providerTransactionId,
      packageCode: item.providerPackageCode,
      expectedPriceUnits,
    });
    try {
      ({ orderNo: providerOrderNo } = await provider.orderProfile({
        transactionId: order.providerTransactionId,
        packageCode: item.providerPackageCode,
        expectedPriceUnits,
      }));
    } catch (error) {
      return handleProviderError(order.id, 'Profile order', error);
    }

    await db
      .update(orders)
      .set({ providerOrderNo, updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), isNull(orders.providerOrderNo)));
    await logOrderEvent(db, order.id, 'ESIM_ORDER_ACCEPTED', 'eSIM Access accepted the profile order', {
      providerOrderNo,
      transactionId: order.providerTransactionId,
    });
    // Allocation takes ~30s; the webhook or the scheduled check picks it up.
    return 'pending';
  }

  let result;
  try {
    result = await provider.queryProfiles({ orderNo: providerOrderNo });
  } catch (error) {
    return handleProviderError(order.id, 'Profile query', error);
  }
  if (result.status === 'allocating') return 'pending';

  const matches = result.profiles.filter(
    (profile) =>
      profile.orderNo === providerOrderNo &&
      (!profile.transactionId || profile.transactionId === order.providerTransactionId),
  );
  await logOrderEvent(db, order.id, 'ESIM_PROFILES_QUERIED', 'eSIM Access allocation checked', {
    endpoint: 'POST /api/v1/open/esim/query',
    providerOrderNo,
    profileCount: result.profiles.length,
    matchingProfileCount: matches.length,
    smdpStatus: matches[0]?.smdpStatus,
    esimStatus: matches[0]?.esimStatus,
  });

  if (matches.length > 1) {
    await failFulfillment(order.id, `Expected one eSIM profile, found ${matches.length}`);
    return 'failed';
  }
  const profile = matches[0];
  if (!profile || !isDeliverable(profile)) return 'pending';

  const delivered = await db.transaction((transaction) =>
    transitionOrder(transaction, {
      orderId: order.id,
      to: 'DELIVERED',
      set: {
        esimTranNo: profile.esimTranNo,
        iccid: profile.iccid,
        lpaActivationCode: profile.activationCode,
        qrUrl: profile.qrCodeUrl,
        esimStatus: profile.esimStatus,
        smdpStatus: profile.smdpStatus,
        esimStatusUpdatedAt: new Date(),
        deliveredAt: new Date(),
        errorMessage: null,
      },
      details: { providerOrderNo, esimTranNo: profile.esimTranNo },
    }),
  );
  if (delivered) await queueDeliveryEmail(order.id, order.customerEmail);
  return 'delivered';
}

function isDeliverable(profile: EsimProfile): boolean {
  return (
    Boolean(profile.activationCode && profile.qrCodeUrl && profile.iccid) &&
    !['CANCEL', 'REVOKED', 'REVOKE', 'SUSPENDED'].includes(profile.esimStatus)
  );
}

async function fulfillTopUp(order: ClaimedOrder): Promise<FulfillmentOutcome> {
  if (order.providerOrderNo === TOPUP_IN_FLIGHT) {
    // A previous attempt died mid-request; we cannot know whether data was added.
    await failFulfillment(
      order.id,
      'A previous top-up request was interrupted. Check the eSIM in the eSIM Access console before retrying.',
    );
    return 'failed';
  }

  const [parent] = order.parentOrderId
    ? await db
        .select({ esimTranNo: orders.esimTranNo, iccid: orders.iccid })
        .from(orders)
        .where(and(eq(orders.id, order.parentOrderId), eq(orders.status, 'DELIVERED')))
        .limit(1)
    : [];
  if (!parent?.esimTranNo) {
    await failFulfillment(order.id, 'Top-up target eSIM is missing or not delivered');
    return 'failed';
  }

  const item = await getPackage(order.packageId);
  const expectedPriceUnits = usdToProviderUnits(item.costUsd);
  await db
    .update(orders)
    .set({ providerOrderNo: TOPUP_IN_FLIGHT })
    .where(eq(orders.id, order.id));
  await logOrderEvent(db, order.id, 'ESIM_TOPUP_REQUESTED', 'eSIM Access top-up requested', {
    endpoint: 'POST /api/v1/open/esim/topup',
    esimTranNo: parent.esimTranNo,
    packageCode: item.providerPackageCode,
    transactionId: order.providerTransactionId,
    expectedPriceUnits,
  });

  let result;
  try {
    result = await getEsimProvider().topUp({
      esimTranNo: parent.esimTranNo,
      packageCode: item.providerPackageCode,
      transactionId: order.providerTransactionId,
      expectedPriceUnits,
    });
  } catch (error) {
    if (classifyProviderError(error) === 'transient') {
      // The provider answered with a retryable error, so nothing was applied.
      await db.update(orders).set({ providerOrderNo: null }).where(eq(orders.id, order.id));
    }
    return handleProviderError(order.id, 'Top-up', error);
  }

  const delivered = await db.transaction((transaction) =>
    transitionOrder(transaction, {
      orderId: order.id,
      to: 'DELIVERED',
      set: {
        providerOrderNo: `TOPUP:${order.providerTransactionId}`,
        esimTranNo: parent.esimTranNo,
        iccid: parent.iccid,
        deliveredAt: new Date(),
        errorMessage: null,
      },
      details: {
        esimTranNo: parent.esimTranNo,
        newExpiry: result.expiresAt,
        newTotalVolumeBytes: result.totalVolumeBytes,
      },
    }),
  );
  if (delivered) await queueDeliveryEmail(order.id, order.customerEmail);
  return 'delivered';
}

async function queueDeliveryEmail(orderId: string, customerEmail: string | null) {
  if (!customerEmail) return;
  if (!env.RESEND_API_KEY) {
    await logOrderEvent(db, orderId, 'DELIVERY_EMAIL_SKIPPED', 'Delivery email skipped: Resend is not configured');
    return;
  }
  try {
    await enqueueDeliveryEmail(orderId);
  } catch (error) {
    // The reconcile sweep retries pending delivery emails.
    console.error('Failed to enqueue delivery email:', error);
  }
}

export async function failFulfillment(orderId: string, reason: string): Promise<void> {
  console.error(`Order ${orderId} fulfillment failed: ${reason}`);
  await db.transaction((transaction) =>
    transitionOrder(transaction, {
      orderId,
      to: 'FAILED',
      set: { errorMessage: reason.slice(0, 1000) },
      details: { reason: reason.slice(0, 1000) },
    }),
  );
}

/**
 * Safety net run every minute: re-enqueues paid orders whose follow-up job was
 * lost (crash, failed enqueue) and fails orders stuck past the deadline.
 */
export async function reconcileFulfillments(): Promise<number> {
  const now = Date.now();
  const stuck = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        inArray(orders.status, [...AWAITING_FULFILLMENT]),
        lt(orders.updatedAt, new Date(now - 2 * 60_000)),
        or(
          isNull(orders.fulfillmentLeaseUntil),
          lt(orders.fulfillmentLeaseUntil, new Date(now)),
        ),
      ),
    )
    .orderBy(asc(orders.updatedAt))
    .limit(50);

  for (const order of stuck) {
    await enqueueFulfillment(order.id);
  }
  return stuck.length;
}

/** Admin action: move a FAILED order back into fulfillment. */
export async function retryFailedOrder(orderId: string, actor: string): Promise<boolean> {
  const restarted = await db.transaction(async (transaction) => {
    const previous = await transitionOrder(transaction, {
      orderId,
      to: 'PROVISIONING',
      from: ['FAILED'],
      set: {
        fulfillmentStartedAt: new Date(),
        fulfillmentLeaseUntil: null,
        errorMessage: null,
      },
      details: { actor },
      message: 'FAILED → PROVISIONING (admin retry)',
    });
    if (!previous) return false;
    // Clear the in-flight marker: the admin has confirmed the top-up was not applied.
    await transaction
      .update(orders)
      .set({ providerOrderNo: null })
      .where(and(eq(orders.id, orderId), eq(orders.providerOrderNo, TOPUP_IN_FLIGHT)));
    return true;
  });
  if (restarted) await enqueueFulfillment(orderId);
  return restarted;
}
