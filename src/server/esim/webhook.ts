import { and, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { orders, providerWebhookEvents } from '@/db/schema';
import { enqueueFulfillment } from '@/server/jobs/client';
import { logOrderEvent } from '@/server/orders/events';

// Envelope documented in the eSIM Access "Webhooks" folder.
export const webhookEnvelopeSchema = z.object({
  notifyType: z.string().min(1),
  notifyId: z.string().min(1).optional(),
  eventGenerateTime: z.string().optional(),
  content: z.record(z.string(), z.unknown()).default({}),
});

// Lenient: a field of an unexpected type is ignored rather than failing the
// delivery, which would make the provider redeliver forever.
const looseString = z
  .unknown()
  .transform((value) =>
    typeof value === 'string' && value !== ''
      ? value
      : typeof value === 'number'
        ? String(value)
        : undefined,
  );

const contentSchema = z.object({
  orderNo: looseString,
  transactionId: looseString,
  esimTranNo: looseString,
  orderStatus: looseString,
  esimStatus: looseString,
  smdpStatus: looseString,
});

export type WebhookResult = 'processed' | 'duplicate' | 'ignored';

/**
 * Records the notification and reacts to it. The payload is only used to
 * find the order and to nudge fulfillment; the profile itself is always read
 * back from the provider API, never trusted from the webhook body.
 */
export async function handleEsimWebhook(payload: unknown): Promise<WebhookResult> {
  const envelope = webhookEnvelopeSchema.parse(payload);
  if (envelope.notifyType === 'CHECK_HEALTH') return 'ignored';

  const content = contentSchema.parse(envelope.content);
  const orderMatchers = [
    content.orderNo ? eq(orders.providerOrderNo, content.orderNo) : undefined,
    content.transactionId
      ? eq(orders.providerTransactionId, content.transactionId)
      : undefined,
    content.esimTranNo
      ? and(eq(orders.esimTranNo, content.esimTranNo), eq(orders.kind, 'ESIM'))
      : undefined,
  ].filter((matcher) => matcher !== undefined);

  const [order] = orderMatchers.length
    ? await db
        .select({ id: orders.id, status: orders.status })
        .from(orders)
        .where(or(...orderMatchers))
        .limit(1)
    : [];

  const notifyId =
    envelope.notifyId ??
    `${envelope.notifyType}:${content.orderNo ?? content.esimTranNo ?? ''}:${envelope.eventGenerateTime ?? Date.now()}`;
  const [inserted] = await db
    .insert(providerWebhookEvents)
    .values({
      notifyId,
      notifyType: envelope.notifyType,
      payload: envelope as Record<string, unknown>,
      orderId: order?.id ?? null,
    })
    .onConflictDoNothing({ target: providerWebhookEvents.notifyId })
    .returning({ id: providerWebhookEvents.id });
  if (!inserted) return 'duplicate';
  if (!order) return 'ignored';

  if (envelope.notifyType === 'ORDER_STATUS') {
    await logOrderEvent(db, order.id, 'ESIM_WEBHOOK_ORDER_STATUS', 'eSIM Access reported an order status change', {
      orderStatus: content.orderStatus,
      providerOrderNo: content.orderNo,
    });
    if (order.status === 'PAID' || order.status === 'PROVISIONING') {
      await enqueueFulfillment(order.id);
    }
    return 'processed';
  }

  if (envelope.notifyType === 'ESIM_STATUS' && (content.esimStatus || content.smdpStatus)) {
    await db
      .update(orders)
      .set({
        ...(content.esimStatus ? { esimStatus: content.esimStatus } : {}),
        ...(content.smdpStatus ? { smdpStatus: content.smdpStatus } : {}),
        esimStatusUpdatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    await logOrderEvent(db, order.id, 'ESIM_STATUS_UPDATED', 'eSIM lifecycle status changed', {
      esimStatus: content.esimStatus,
      smdpStatus: content.smdpStatus,
    });
    return 'processed';
  }

  // DATA_USAGE, VALIDITY_USAGE, SMDP_EVENT: kept in provider_webhook_events for now.
  return 'processed';
}
