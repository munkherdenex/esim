import { cookies } from 'next/headers';
import { z } from 'zod';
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

const notFound = () =>
  Response.json(
    { error: 'Захиалгын дугаар эсвэл утасны дугаар таарсангүй.' },
    { status: 404 },
  );

export async function POST(request: Request): Promise<Response> {
  // Tight limits: code + phone is the only secret here, so guessing must be slow.
  if (!(await checkRateLimit(`my-esim:${getClientIp(request.headers)}`, 10, 10 * 60_000))) {
    return tooManyRequests();
  }

  const body = await readJsonBody(request, 1024);
  const parsed = body.ok ? lookupSchema.safeParse(body.body) : undefined;
  const code = parsed?.success ? normalizePublicOrderCode(parsed.data.code) : undefined;
  const phone = parsed?.success ? normalizeMongolianPhone(parsed.data.phone) : undefined;
  if (!code || !phone) return notFound();
  if (!(await checkRateLimit(`my-esim-code:${code}`, 10, 60 * 60_000))) {
    return tooManyRequests();
  }

  const order = await findEsimByCodeAndPhone(code, phone);
  if (!order) return notFound();
  if (order.kind !== 'ESIM' || order.status !== 'DELIVERED') {
    return Response.json(
      { error: 'Энэ захиалгын eSIM хараахан бэлэн болоогүй байна. Захиалгын холбоосоо ашиглана уу.' },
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
