import { cookies } from 'next/headers';
import { z } from 'zod';
import { defineMessages, type Locale } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { env } from '@/lib/env';
import { normalizeMongolianPhone } from '@/lib/phone';
import { checkRateLimit, tooManyRequests } from '@/server/lib/rate-limit';
import { getClientIp, readJsonBody } from '@/server/lib/request';
import {
  createMyEsimSession,
  findEsimByCodeAndPhone,
  MY_ESIM_COOKIE,
  MY_ESIM_SESSION_SECONDS,
} from '@/server/my-esim/service';
import { normalizePublicOrderCode } from '@/server/orders/token';

export const runtime = 'nodejs';

const lookupSchema = z.object({
  code: z.string().max(40),
  phone: z.string().max(30),
});

const messages = defineMessages({
  mn: {
    notFound: 'Захиалгын дугаар эсвэл утасны дугаар таарсангүй.',
    notReady: 'Энэ захиалгын eSIM хараахан бэлэн болоогүй байна. Захиалгын холбоосоо ашиглана уу.',
  },
  en: {
    notFound: "The order number and phone number don't match.",
    notReady: "This order's eSIM isn't ready yet. Please use your order link.",
  },
});

const notFound = (locale: Locale) =>
  Response.json(
    { error: messages[locale].notFound },
    { status: 404 },
  );

export async function POST(request: Request): Promise<Response> {
  const locale = await getLocale();
  // Tight limits: code + phone is the only secret here, so guessing must be slow.
  if (!(await checkRateLimit(`my-esim:${getClientIp(request.headers)}`, 10, 10 * 60_000))) {
    return tooManyRequests(locale);
  }

  const body = await readJsonBody(request, 1024);
  const parsed = body.ok ? lookupSchema.safeParse(body.body) : undefined;
  const code = parsed?.success ? normalizePublicOrderCode(parsed.data.code) : undefined;
  const phone = parsed?.success ? normalizeMongolianPhone(parsed.data.phone) : undefined;
  if (!code || !phone) return notFound(locale);
  if (!(await checkRateLimit(`my-esim-code:${code}`, 10, 60 * 60_000))) {
    return tooManyRequests(locale);
  }

  const order = await findEsimByCodeAndPhone(code, phone);
  if (!order) return notFound(locale);
  if (order.kind !== 'ESIM' || order.status !== 'DELIVERED') {
    return Response.json(
      { error: messages[locale].notReady },
      { status: 409 },
    );
  }

  const store = await cookies();
  store.set(MY_ESIM_COOKIE, createMyEsimSession(order.id), {
    httpOnly: true,
    secure: env.APP_URL.startsWith('https://'),
    sameSite: 'lax',
    path: '/',
    maxAge: MY_ESIM_SESSION_SECONDS,
  });
  return Response.json({ url: `/my-esim/${encodeURIComponent(code)}` });
}
