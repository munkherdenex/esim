import { z } from 'zod';
import { db } from '@/db';
import { isMockPaymentAllowed } from '@/lib/env';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { enqueueVerifyPayment } from '@/server/jobs/client';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import { findOrderByAccessToken } from '@/server/orders/access';
import { logOrderEvent } from '@/server/orders/events';

export const runtime = 'nodejs';

const messages = defineMessages({
  mn: {
    orderNotFound: 'Захиалга олдсонгүй.',
    notPayable: 'Энэ захиалга төлбөр хүлээн авах боломжгүй байна.',
  },
  en: {
    orderNotFound: 'Order not found.',
    notPayable: 'This order can no longer accept a payment.',
  },
});

const mockPaymentSchema = z.object({
  publicCode: z.string().max(40),
  accessToken: z.string(),
});

/** Development-only: simulates the customer paying the mock QPay invoice. */
export async function POST(request: Request): Promise<Response> {
  if (!isMockPaymentAllowed) {
    return Response.json({ error: 'Mock payment is disabled.' }, { status: 404 });
  }
  const locale = await getLocale();
  const t = messages[locale];
  if (!(await checkRateLimit(`mock-payment:${getClientIp(request.headers)}`, 20, 60_000))) {
    return tooManyRequests(locale);
  }

  const body = await readJsonBody(request, 1024);
  const parsed = body.ok ? mockPaymentSchema.safeParse(body.body) : undefined;
  const order = parsed?.success
    ? await findOrderByAccessToken(parsed.data.publicCode, parsed.data.accessToken)
    : undefined;
  if (!order) return Response.json({ error: t.orderNotFound }, { status: 404 });
  if (!order.qpayInvoiceId || !['PENDING_PAYMENT', 'EXPIRED'].includes(order.status)) {
    return Response.json(
      { error: t.notPayable },
      { status: 409 },
    );
  }

  await logOrderEvent(db, order.id, 'MOCK_PAYMENT_CONFIRMED', 'Mock payment made by the order holder', {
    invoiceId: order.qpayInvoiceId,
    amountMnt: order.priceMnt,
  });
  // Mirrors production: the payment is only recognised after a verification job runs.
  await enqueueVerifyPayment(order.id, 'mock');
  return Response.json({ accepted: true });
}
