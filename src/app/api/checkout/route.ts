import { z } from 'zod';
import { normalizeMongolianPhone } from '@/lib/phone';
import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { createCheckoutOrder } from '@/server/orders/create-checkout-order';
import { checkoutResponse } from '@/server/orders/checkout-response';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import { ACCESS_TOKEN_PATTERN } from '@/server/orders/token';

export const runtime = 'nodejs';

const messages = defineMessages({
  mn: {
    invalidRequest: 'Мэдээллээ шалгаад дахин оролдоно уу.',
    invalidPhone: 'Утасны дугаараа 8 оронтойгоор зөв оруулна уу.',
    serverError: 'Захиалга үүсгэхэд алдаа гарлаа. Дахин оролдоно уу.',
  },
  en: {
    invalidRequest: 'Please check your details and try again.',
    invalidPhone: 'Please enter a valid 8-digit phone number.',
    serverError: 'Something went wrong while creating your order. Please try again.',
  },
});

const checkoutRequestSchema = z
  .object({
    packageId: z.string().uuid(),
    customerPhone: z.string().max(30),
    customerEmail: z.union([z.literal(''), z.string().trim().email().max(254)]).optional(),
    compatibilityConfirmed: z.literal(true),
    refundPolicyAccepted: z.literal(true),
    idempotencyKey: z.string().regex(ACCESS_TOKEN_PATTERN),
  })
  .strict();

export async function POST(request: Request): Promise<Response> {
  const locale = await getLocale();
  const t = messages[locale];
  if (!(await checkRateLimit(`checkout:${getClientIp(request.headers)}`, 8, 60_000))) {
    return tooManyRequests(locale);
  }

  const body = await readJsonBody(request);
  const parsed = body.ok ? checkoutRequestSchema.safeParse(body.body) : undefined;
  if (!parsed?.success) {
    return Response.json(
      { error: t.invalidRequest, retryable: false },
      { status: 400 },
    );
  }
  const customerPhone = normalizeMongolianPhone(parsed.data.customerPhone);
  if (!customerPhone) {
    return Response.json(
      { error: t.invalidPhone, field: 'customerPhone', retryable: false },
      { status: 400 },
    );
  }

  try {
    const result = await createCheckoutOrder({
      kind: 'ESIM',
      packageId: parsed.data.packageId,
      customerPhone,
      customerEmail: parsed.data.customerEmail || undefined,
      idempotencyKey: parsed.data.idempotencyKey,
      locale,
    });
    return checkoutResponse(result, locale);
  } catch (error) {
    console.error('Checkout request failed:', error);
    return Response.json(
      { error: t.serverError, retryable: true },
      { status: 500 },
    );
  }
}
