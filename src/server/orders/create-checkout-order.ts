import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { env } from '@/lib/env';
import type { Locale } from '@/i18n/config';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { getPaymentProvider } from '@/server/qpay';
import { signValue } from '@/server/lib/signing';
import { createPublicOrderCode, hashAccessToken } from './token';
import { encryptAccessToken } from './encrypted-token';
import { errorMessage, logOrderEvent, transitionOrder } from './events';

export const INVOICE_LIFETIME_MS = 30 * 60 * 1000;
export const QPAY_CALLBACK_PURPOSE = 'qpay-callback';

export type CheckoutOrderResult =
  | { kind: 'created' | 'existing'; publicCode: string; accessToken: string }
  | { kind: 'unavailable' }
  | { kind: 'in-progress'; publicCode: string }
  | { kind: 'invoice-failed'; publicCode: string };

export type CheckoutInput =
  | {
      kind: 'ESIM';
      packageId: string;
      customerPhone: string;
      customerEmail?: string;
      /** Client-generated 64-hex key; doubles as the order page access token. */
      idempotencyKey: string;
      /** Language of the customer-facing invoice description (Mongolian by default). */
      locale?: Locale;
    }
  | {
      kind: 'TOPUP';
      packageId: string;
      parentOrderId: string;
      customerPhone: string;
      customerEmail?: string | null;
      idempotencyKey: string;
      locale?: Locale;
    };

export function buildQPayCallbackUrl(orderId: string): string {
  const url = new URL('/api/qpay/callback', env.APP_URL);
  url.searchParams.set('orderId', orderId);
  url.searchParams.set('sig', signValue(QPAY_CALLBACK_PURPOSE, orderId));
  return url.toString();
}

async function findByIdempotencyKey(idempotencyHash: string) {
  const [existing] = await db
    .select({
      publicCode: orders.publicCode,
      status: orders.status,
      qpayInvoiceId: orders.qpayInvoiceId,
      qpayInvoiceAttemptedAt: orders.qpayInvoiceAttemptedAt,
    })
    .from(orders)
    .where(eq(orders.checkoutIdempotencyKeyHash, idempotencyHash))
    .limit(1);
  return existing;
}

function resultForExisting(
  existing: NonNullable<Awaited<ReturnType<typeof findByIdempotencyKey>>>,
  accessToken: string,
): CheckoutOrderResult {
  if (existing.qpayInvoiceId) {
    return { kind: 'existing', publicCode: existing.publicCode, accessToken };
  }
  if (existing.status === 'EXPIRED') {
    return { kind: 'invoice-failed', publicCode: existing.publicCode };
  }
  return { kind: 'in-progress', publicCode: existing.publicCode };
}

/**
 * Creates the order row and its QPay invoice. Retrying with the same
 * idempotency key (double-click, flaky network) returns the same order.
 */
export async function createCheckoutOrder(
  input: CheckoutInput,
): Promise<CheckoutOrderResult> {
  const idempotencyHash = hashAccessToken(input.idempotencyKey);
  const existing = await findByIdempotencyKey(idempotencyHash);
  if (existing) return resultForExisting(existing, input.idempotencyKey);

  const [packageRecord] = await db
    .select({
      id: packages.id,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      priceMnt: packages.priceMnt,
      packageType: packages.packageType,
    })
    .from(packages)
    .where(
      and(
        eq(packages.id, input.packageId),
        eq(packages.isActive, true),
        eq(packages.providerAvailable, true),
        eq(packages.packageType, input.kind === 'ESIM' ? 'BASE' : 'TOPUP'),
      ),
    )
    .limit(1);
  if (!packageRecord || packageRecord.priceMnt <= 0) return { kind: 'unavailable' };

  const orderId = randomUUID();
  const publicCode = createPublicOrderCode();
  const inserted = await db.transaction(async (transaction) => {
    const [created] = await transaction
      .insert(orders)
      .values({
        id: orderId,
        kind: input.kind,
        parentOrderId: input.kind === 'TOPUP' ? input.parentOrderId : null,
        publicCode,
        accessTokenHash: idempotencyHash,
        accessTokenEncrypted: encryptAccessToken(input.idempotencyKey),
        checkoutIdempotencyKeyHash: idempotencyHash,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail ?? null,
        packageId: packageRecord.id,
        priceMnt: packageRecord.priceMnt,
        providerTransactionId: `holbo-${randomUUID()}`,
        expiresAt: new Date(Date.now() + INVOICE_LIFETIME_MS),
        qpayInvoiceAttemptedAt: new Date(),
      })
      .onConflictDoNothing({ target: orders.checkoutIdempotencyKeyHash })
      .returning({ id: orders.id });
    if (!created) return false;

    await logOrderEvent(transaction, orderId, 'ORDER_CREATED', 'Checkout order created', {
      kind: input.kind,
      packageId: packageRecord.id,
      countryCode: packageRecord.countryCode,
      dataGb: packageRecord.dataGb,
      validityDays: packageRecord.validityDays,
      priceMnt: packageRecord.priceMnt,
      parentOrderId: input.kind === 'TOPUP' ? input.parentOrderId : undefined,
    });
    return true;
  });

  if (!inserted) {
    // A concurrent request with the same key won the insert.
    const concurrent = await findByIdempotencyKey(idempotencyHash);
    if (!concurrent) throw new Error('Checkout idempotency conflict without an order');
    return resultForExisting(concurrent, input.idempotencyKey);
  }

  const description =
    input.kind === 'ESIM'
      ? `Holbo eSIM ${publicCode}`
      : input.locale === 'en'
        ? `Holbo top-up ${publicCode}`
        : `Holbo цэнэглэлт ${publicCode}`;
  try {
    const invoice = await getPaymentProvider().createInvoice({
      senderInvoiceNo: orderId.replaceAll('-', ''),
      description,
      amountMnt: packageRecord.priceMnt,
      callbackUrl: buildQPayCallbackUrl(orderId),
      receiverCode: input.customerPhone,
    });

    await db.transaction(async (transaction) => {
      await transaction
        .update(orders)
        .set({
          qpayInvoiceId: invoice.invoiceId,
          qpayQrText: invoice.qrText,
          qpayQrImage: invoice.qrImage,
          qpayShortUrl: invoice.shortUrl ?? null,
          qpayUrls: invoice.urls,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));
      await logOrderEvent(transaction, orderId, 'QPAY_INVOICE_CREATED', 'QPay invoice created', {
        provider: env.QPAY_PROVIDER,
        endpoint: 'POST /v2/invoice',
        invoiceId: invoice.invoiceId,
        amountMnt: packageRecord.priceMnt,
        bankLinkCount: invoice.urls.length,
      });
    });

    return { kind: 'created', publicCode, accessToken: input.idempotencyKey };
  } catch (error) {
    console.error('QPay invoice creation failed:', error);
    await db.transaction(async (transaction) => {
      await logOrderEvent(transaction, orderId, 'QPAY_INVOICE_FAILED', 'QPay invoice creation failed', {
        provider: env.QPAY_PROVIDER,
        endpoint: 'POST /v2/invoice',
        error: errorMessage(error),
      });
      // Close the order so the customer can simply try again with a new checkout.
      await transitionOrder(transaction, {
        orderId,
        to: 'EXPIRED',
        set: { errorMessage: 'Invoice creation failed' },
        message: 'Invoice could not be created; order closed',
      });
    });
    return { kind: 'invoice-failed', publicCode };
  }
}
