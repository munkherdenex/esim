import { and, asc, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { env } from '@/lib/env';
import { getCountryByCode } from '@/lib/catalog';
import { decryptAccessToken } from '@/server/orders/encrypted-token';
import { logOrderEvent } from '@/server/orders/events';
import { enqueueDeliveryEmail } from '@/server/jobs/client';
import { sendDeliveryEmail } from './delivery-email';

async function markEmailDone(orderId: string, type: string, message: string) {
  const now = new Date();
  await db.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(orders)
      .set({ deliveryEmailCompletedAt: now, updatedAt: now })
      .where(and(eq(orders.id, orderId), isNull(orders.deliveryEmailCompletedAt)))
      .returning({ id: orders.id });
    if (updated) await logOrderEvent(transaction, orderId, type, message);
  });
}

export async function sendOrderDeliveryEmail(orderId: string): Promise<void> {
  const [order] = await db
    .select({
      kind: orders.kind,
      publicCode: orders.publicCode,
      status: orders.status,
      customerEmail: orders.customerEmail,
      accessTokenEncrypted: orders.accessTokenEncrypted,
      qrUrl: orders.qrUrl,
      deliveryEmailCompletedAt: orders.deliveryEmailCompletedAt,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(eq(orders.id, orderId))
    .limit(1);

  if (
    !order ||
    order.status !== 'DELIVERED' ||
    !order.customerEmail ||
    order.deliveryEmailCompletedAt ||
    !env.RESEND_API_KEY
  ) {
    return;
  }

  if (!order.accessTokenEncrypted || (order.kind === 'ESIM' && !order.qrUrl)) {
    await markEmailDone(
      orderId,
      'DELIVERY_EMAIL_SKIPPED',
      'Delivery email skipped: the order link could not be rebuilt (no encrypted token)',
    );
    return;
  }

  await sendDeliveryEmail({
    orderId,
    kind: order.kind,
    publicCode: order.publicCode,
    customerEmail: order.customerEmail,
    accessToken: decryptAccessToken(order.accessTokenEncrypted),
    qrUrl: order.qrUrl ?? undefined,
    countryName: getCountryByCode(order.countryCode)?.name ?? order.countryCode,
    dataGb: order.dataGb,
    validityDays: order.validityDays,
  });
  await markEmailDone(orderId, 'DELIVERY_EMAIL_SENT', 'Delivery email sent');
}

/** Re-enqueues delivery emails whose job was lost or exhausted its retries. */
export async function reconcileDeliveryEmails(): Promise<number> {
  if (!env.RESEND_API_KEY) return 0;
  const pending = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, 'DELIVERED'),
        isNotNull(orders.customerEmail),
        isNull(orders.deliveryEmailCompletedAt),
        lt(orders.deliveredAt, new Date(Date.now() - 5 * 60_000)),
      ),
    )
    .orderBy(asc(orders.deliveredAt))
    .limit(20);
  for (const order of pending) {
    await enqueueDeliveryEmail(order.id);
  }
  return pending.length;
}
