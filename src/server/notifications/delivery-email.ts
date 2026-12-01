import { z } from 'zod';
import { env } from '@/lib/env';

export interface DeliveryEmailInput {
  orderId: string;
  kind: 'ESIM' | 'TOPUP';
  publicCode: string;
  customerEmail: string;
  accessToken: string;
  /** Only for new eSIMs. */
  qrUrl?: string;
  countryName: string;
  dataGb: number;
  validityDays: number;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildOrderUrl(publicCode: string, accessToken: string): string {
  const orderUrl = new URL(`/order/${encodeURIComponent(publicCode)}`, env.APP_URL);
  orderUrl.searchParams.set('t', accessToken);
  return orderUrl.toString();
}

export function buildDeliveryEmail(input: DeliveryEmailInput) {
  const orderUrl = buildOrderUrl(input.publicCode, input.accessToken);
  const plan = `${input.countryName} · ${input.dataGb} GB · ${input.validityDays} хоног`;
  const shell = (body: string) =>
    `<div style="font-family:Arial,sans-serif;color:#173b33;line-height:1.6;max-width:520px;margin:0 auto;padding:24px">${body}<p style="color:#7a8980;font-size:12px;margin-top:32px">Holbo — Монгол аялагчдад зориулсан eSIM</p></div>`;

  if (input.kind === 'TOPUP') {
    return {
      subject: 'Таны eSIM цэнэглэгдлээ',
      text: [
        'Таны eSIM амжилттай цэнэглэгдлээ.',
        `Багц: ${plan}`,
        `Захиалгын дугаар: ${input.publicCode}`,
        `Дэлгэрэнгүй: ${orderUrl}`,
      ].join('\n'),
      html: shell(
        `<h1 style="font-size:22px">Таны eSIM цэнэглэгдлээ</h1><p>${escapeHtml(plan)}</p><p>Захиалгын дугаар: <strong>${escapeHtml(input.publicCode)}</strong></p><p><a href="${escapeHtml(orderUrl)}">Дэлгэрэнгүй харах</a></p>`,
      ),
    };
  }

  const qrUrl = input.qrUrl ? new URL(input.qrUrl, env.APP_URL) : undefined;
  if (qrUrl && !['https:', 'http:'].includes(qrUrl.protocol)) {
    throw new Error('eSIM QR URL must use HTTP or HTTPS');
  }
  return {
    subject: 'Таны Holbo eSIM бэлэн боллоо',
    text: [
      'Таны eSIM бэлэн боллоо.',
      `Багц: ${plan}`,
      `Захиалгын дугаар: ${input.publicCode}`,
      `QR код болон суулгах заавар: ${orderUrl}`,
      'Нислэгээс өмнө гэртээ, Wi-Fi-д холбогдсон үедээ суулгаарай.',
    ].join('\n'),
    html: shell(
      `<h1 style="font-size:22px">Таны eSIM бэлэн боллоо</h1><p>${escapeHtml(plan)}<br/>Захиалгын дугаар: <strong>${escapeHtml(input.publicCode)}</strong></p>${
        qrUrl
          ? `<p><img src="${escapeHtml(qrUrl.toString())}" width="220" height="220" alt="Таны eSIM QR код" /></p>`
          : ''
      }<p><a href="${escapeHtml(orderUrl)}" style="display:inline-block;background:#173b33;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">QR код болон суулгах заавар</a></p><p><strong>Нислэгээс өмнө гэртээ, Wi-Fi-д холбогдсон үедээ суулгаарай.</strong> QR кодыг өөр хүнд бүү дамжуулаарай — нэг л удаа суулгах боломжтой.</p>`,
    ),
  };
}

export async function sendDeliveryEmail(input: DeliveryEmailInput): Promise<void> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new Error('RESEND_API_KEY and RESEND_FROM_EMAIL are required');
  }

  const email = buildDeliveryEmail(input);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `holbo-delivery-${input.orderId}`,
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [input.customerEmail],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Resend delivery email failed with HTTP ${response.status}`);
  }
  const parsed = z
    .object({ id: z.string().min(1) })
    .safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new Error('Resend response did not include an email id');
  }
}
