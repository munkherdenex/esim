import { z } from 'zod';
import { normalizeMongolianPhone } from '@/lib/phone';
import { createCheckoutOrder } from '@/server/orders/create-checkout-order';
import { checkoutResponse } from '@/server/orders/checkout-response';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import { ACCESS_TOKEN_PATTERN } from '@/server/orders/token';

export const runtime = 'nodejs';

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
  if (!(await checkRateLimit(`checkout:${getClientIp(request.headers)}`, 8, 60_000))) {
    return tooManyRequests();
  }

  const body = await readJsonBody(request);
  const parsed = body.ok ? checkoutRequestSchema.safeParse(body.body) : undefined;
  if (!parsed?.success) {
    return Response.json(
      { error: 'Мэдээллээ шалгаад дахин оролдоно уу.', retryable: false },
      { status: 400 },
    );
  }
  const customerPhone = normalizeMongolianPhone(parsed.data.customerPhone);
  if (!customerPhone) {
    return Response.json(
      { error: 'Утасны дугаараа 8 оронтойгоор зөв оруулна уу.', field: 'customerPhone', retryable: false },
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
    });
    return checkoutResponse(result);
  } catch (error) {
    console.error('Checkout request failed:', error);
    return Response.json(
      { error: 'Захиалга үүсгэхэд алдаа гарлаа. Дахин оролдоно уу.', retryable: true },
      { status: 500 },
    );
  }
}
