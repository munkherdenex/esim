import { cookies } from 'next/headers';
import { z } from 'zod';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import {
  createTopUpCheckout,
  MY_ESIM_COOKIE,
  resolveManagedEsim,
} from '@/server/my-esim/service';
import { checkoutResponse } from '@/server/orders/checkout-response';
import { ACCESS_TOKEN_PATTERN } from '@/server/orders/token';

export const runtime = 'nodejs';

const topUpSchema = z
  .object({
    packageId: z.string().uuid(),
    idempotencyKey: z.string().regex(ACCESS_TOKEN_PATTERN),
    accessToken: z.string().regex(ACCESS_TOKEN_PATTERN).optional(),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  if (!(await checkRateLimit(`topup:${getClientIp(request.headers)}`, 8, 60_000))) {
    return tooManyRequests();
  }
  const { code } = await context.params;
  const body = await readJsonBody(request, 2048);
  const parsed = body.ok ? topUpSchema.safeParse(body.body) : undefined;
  if (!parsed?.success) {
    return Response.json({ error: 'Хүсэлтийн мэдээлэл буруу байна.', retryable: false }, { status: 400 });
  }

  const orderId = await resolveManagedEsim({
    publicCode: code,
    sessionToken: (await cookies()).get(MY_ESIM_COOKIE)?.value,
    accessToken: parsed.data.accessToken,
  });
  if (!orderId) {
    return Response.json(
      { error: 'Хандах эрх дууссан байна. Захиалгаа дахин хайна уу.', retryable: false },
      { status: 401 },
    );
  }

  try {
    return checkoutResponse(
      await createTopUpCheckout({
        orderId,
        packageId: parsed.data.packageId,
        idempotencyKey: parsed.data.idempotencyKey,
      }),
    );
  } catch (error) {
    console.error('Top-up checkout failed:', error);
    return Response.json(
      { error: 'Цэнэглэлтийн захиалга үүсгэхэд алдаа гарлаа. Дахин оролдоно уу.', retryable: true },
      { status: 500 },
    );
  }
}
