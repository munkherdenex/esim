import { z } from 'zod';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { enqueueVerifyPayment } from '@/server/jobs/client';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import { findOrderByAccessToken } from '@/server/orders/access';

export const runtime = 'nodejs';

const messages = defineMessages({
  mn: {
    orderNotFound: 'Захиалга олдсонгүй.',
    temporaryError: 'Түр алдаа гарлаа. Дахин оролдоно уу.',
  },
  en: {
    orderNotFound: 'Order not found.',
    temporaryError: 'A temporary error occurred. Please try again.',
  },
});

/**
 * "I have paid" button: asks the worker to check QPay now, in case the QPay
 * callback is delayed or lost. Throttled per order and per IP.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const { code } = await context.params;
  const locale = await getLocale();
  const t = messages[locale];
  const body = await readJsonBody(request, 1024);
  const parsed = body.ok ? z.object({ accessToken: z.string() }).safeParse(body.body) : undefined;
  const order = parsed?.success
    ? await findOrderByAccessToken(code, parsed.data.accessToken)
    : undefined;
  if (!order) return Response.json({ error: t.orderNotFound }, { status: 404 });

  const ip = getClientIp(request.headers);
  if (
    !(await checkRateLimit(`check-payment:${ip}`, 10, 60_000)) ||
    !(await checkRateLimit(`check-payment-order:${order.id}`, 4, 60_000))
  ) {
    return tooManyRequests(locale);
  }
  if (order.status !== 'PENDING_PAYMENT' && order.status !== 'EXPIRED') {
    return Response.json({ status: order.status });
  }

  try {
    await enqueueVerifyPayment(order.id, 'customer');
  } catch (error) {
    console.error('Failed to enqueue customer payment check:', error);
    return Response.json({ error: t.temporaryError }, { status: 503 });
  }
  return Response.json({ status: order.status, queued: true });
}
