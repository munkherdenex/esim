import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { orders } from '@/db/schema';
import { enqueueVerifyPayment } from '@/server/jobs/client';
import { verifySignedValue } from '@/server/lib/signing';
import { logOrderEvent } from '@/server/orders/events';
import { QPAY_CALLBACK_PURPOSE } from '@/server/orders/create-checkout-order';

export const runtime = 'nodejs';

function success(): Response {
  // QPay expects a fast 200 with the body SUCCESS, whatever happens on our side.
  return new Response('SUCCESS', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

/**
 * The callback is only a hint. It never marks anything paid: it queues a job
 * that asks QPay's payment-check API, which is the single source of truth.
 */
async function handleCallback(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const orderId = z.string().uuid().safeParse(url.searchParams.get('orderId'));
  const signature = url.searchParams.get('sig') ?? '';
  if (!orderId.success || !verifySignedValue(QPAY_CALLBACK_PURPOSE, orderId.data, signature)) {
    console.warn('Ignoring QPay callback with a missing or invalid signature');
    return success();
  }

  try {
    const [order] = await db
      .select({ id: orders.id, status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId.data))
      .limit(1);
    if (!order) return success();

    await logOrderEvent(db, order.id, 'QPAY_CALLBACK_RECEIVED', 'QPay callback received', {
      method: request.method,
      status: order.status,
      paymentId: url.searchParams.get('payment_id') ?? undefined,
    });
    if (order.status === 'PENDING_PAYMENT' || order.status === 'EXPIRED') {
      await enqueueVerifyPayment(order.id, 'callback');
    }
  } catch (error) {
    // The pending-payment sweep will still verify this order.
    console.error('Failed to process QPay callback:', error);
  }
  return success();
}

export const GET = handleCallback;
export const POST = handleCallback;
