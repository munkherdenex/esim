import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { isWellFormedAccessToken, matchesAccessToken } from './token';

/**
 * Loads an order for someone holding its secret link. Returns undefined for a
 * wrong code or token alike, so callers cannot tell which one was wrong.
 * The LPA code and QR are included; callers must only show them once DELIVERED.
 */
export async function findOrderByAccessToken(publicCode: string, accessToken: unknown) {
  if (!isWellFormedAccessToken(accessToken) || publicCode.length > 40) return undefined;

  const [order] = await db
    .select({
      id: orders.id,
      kind: orders.kind,
      parentOrderId: orders.parentOrderId,
      publicCode: orders.publicCode,
      accessTokenHash: orders.accessTokenHash,
      status: orders.status,
      priceMnt: orders.priceMnt,
      customerPhone: orders.customerPhone,
      customerEmail: orders.customerEmail,
      qpayInvoiceId: orders.qpayInvoiceId,
      qpayQrText: orders.qpayQrText,
      qpayQrImage: orders.qpayQrImage,
      qpayShortUrl: orders.qpayShortUrl,
      qpayUrls: orders.qpayUrls,
      expiresAt: orders.expiresAt,
      paidAt: orders.paidAt,
      deliveredAt: orders.deliveredAt,
      iccid: orders.iccid,
      lpaActivationCode: orders.lpaActivationCode,
      qrUrl: orders.qrUrl,
      esimStatus: orders.esimStatus,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      supportsChinaSocialApps: packages.supportsChinaSocialApps,
      validityStartsOnInstall: packages.validityStartsOnInstall,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(eq(orders.publicCode, publicCode))
    .limit(1);

  if (!order || !matchesAccessToken(accessToken, order.accessTokenHash)) return undefined;
  return order;
}

export type AccessibleOrder = NonNullable<Awaited<ReturnType<typeof findOrderByAccessToken>>>;

/** The LPA activation details, only once the eSIM is delivered. */
export function deliveredProfile(order: AccessibleOrder) {
  if (
    order.kind !== 'ESIM' ||
    order.status !== 'DELIVERED' ||
    !order.lpaActivationCode ||
    !order.qrUrl
  ) {
    return undefined;
  }
  return {
    iccid: order.iccid,
    activationCode: order.lpaActivationCode,
    qrUrl: order.qrUrl,
  };
}
