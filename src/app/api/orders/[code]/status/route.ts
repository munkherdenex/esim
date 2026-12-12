import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp } from '@/server/lib/request';
import { deliveredProfile, findOrderByAccessToken } from '@/server/orders/access';

export const runtime = 'nodejs';

const messages = defineMessages({
  mn: { orderNotFound: 'Захиалга олдсонгүй.' },
  en: { orderNotFound: 'Order not found.' },
});

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
): Promise<Response> {
  const locale = await getLocale();
  if (!(await checkRateLimit(`order-status:${getClientIp(request.headers)}`, 40, 60_000))) {
    return tooManyRequests(locale);
  }
  const { code } = await context.params;
  const order = await findOrderByAccessToken(code, new URL(request.url).searchParams.get('t'));
  if (!order) {
    return Response.json({ error: messages[locale].orderNotFound }, { status: 404 });
  }

  return Response.json(
    {
      status: order.status,
      kind: order.kind,
      expiresAt: order.expiresAt?.toISOString() ?? null,
      deliveredAt: order.deliveredAt?.toISOString() ?? null,
      profile: deliveredProfile(order) ?? null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
