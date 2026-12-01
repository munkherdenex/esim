import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { getEsimProvider, type EsimPackage } from '@/server/esim';
import { upsertPackage } from '@/server/packages/sync-packages';
import { getPricingConfig } from '@/server/pricing/get-pricing-config';
import { createCheckoutOrder, type CheckoutOrderResult } from '@/server/orders/create-checkout-order';
import { matchesAccessToken } from '@/server/orders/token';
import { createSignedToken, readSignedToken } from '@/server/lib/signing';

export const MY_ESIM_COOKIE = 'holbo_my_esim';
const MY_ESIM_PURPOSE = 'my-esim-session';
export const MY_ESIM_SESSION_SECONDS = 2 * 60 * 60;

export function createMyEsimSession(orderId: string): string {
  return createSignedToken(MY_ESIM_PURPOSE, { orderId }, MY_ESIM_SESSION_SECONDS);
}

export function readMyEsimSession(token: string | undefined): string | undefined {
  return readSignedToken<{ orderId: string }>(MY_ESIM_PURPOSE, token)?.orderId;
}

/** Finds a delivered eSIM by its public code and the phone used at checkout. */
export async function findEsimByCodeAndPhone(publicCode: string, phone: string) {
  const [order] = await db
    .select({ id: orders.id, status: orders.status, kind: orders.kind })
    .from(orders)
    .where(and(eq(orders.publicCode, publicCode), eq(orders.customerPhone, phone)))
    .limit(1);
  return order;
}

/**
 * Resolves which eSIM the visitor may manage, from either the lookup session
 * cookie or the order page access token. Top-up orders resolve to their eSIM.
 */
export async function resolveManagedEsim(input: {
  publicCode: string;
  sessionToken?: string;
  accessToken?: string;
}) {
  const [order] = await db
    .select({
      id: orders.id,
      kind: orders.kind,
      parentOrderId: orders.parentOrderId,
      accessTokenHash: orders.accessTokenHash,
    })
    .from(orders)
    .where(eq(orders.publicCode, input.publicCode))
    .limit(1);
  if (!order) return undefined;

  const authorized =
    readMyEsimSession(input.sessionToken) === order.id ||
    (input.accessToken !== undefined &&
      matchesAccessToken(input.accessToken, order.accessTokenHash));
  if (!authorized) return undefined;
  return order.kind === 'TOPUP' && order.parentOrderId ? order.parentOrderId : order.id;
}

export async function getEsimDetails(orderId: string) {
  const [order] = await db
    .select({
      id: orders.id,
      publicCode: orders.publicCode,
      status: orders.status,
      customerPhone: orders.customerPhone,
      customerEmail: orders.customerEmail,
      esimTranNo: orders.esimTranNo,
      iccid: orders.iccid,
      esimStatus: orders.esimStatus,
      smdpStatus: orders.smdpStatus,
      deliveredAt: orders.deliveredAt,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(and(eq(orders.id, orderId), eq(orders.kind, 'ESIM')))
    .limit(1);
  if (!order) return undefined;

  const topUps = await db
    .select({
      publicCode: orders.publicCode,
      status: orders.status,
      priceMnt: orders.priceMnt,
      createdAt: orders.createdAt,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(
      and(
        eq(orders.parentOrderId, orderId),
        inArray(orders.status, ['PAID', 'PROVISIONING', 'DELIVERED', 'FAILED']),
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(20);

  return { ...order, topUps };
}

export interface EsimUsageView {
  usedBytes: number;
  totalBytes: number;
  lastUpdateTime?: string;
  expiresAt?: string;
  esimStatus?: string;
  smdpStatus?: string;
}

// Usage only refreshes every 2-3 hours upstream; cache to respect the 8 req/s limit.
const usageCache = new Map<string, { at: number; value: EsimUsageView }>();
const USAGE_TTL_MS = 5 * 60 * 1000;

export async function getEsimUsage(esimTranNo: string): Promise<EsimUsageView> {
  const cached = usageCache.get(esimTranNo);
  if (cached && Date.now() - cached.at < USAGE_TTL_MS) return cached.value;

  const provider = getEsimProvider();
  const [usage] = await provider.getUsage([esimTranNo]);
  const profileResult = await provider.queryProfiles({ esimTranNo });
  const profile =
    profileResult.status === 'ready'
      ? profileResult.profiles.find((item) => item.esimTranNo === esimTranNo)
      : undefined;

  const value: EsimUsageView = {
    usedBytes: usage?.usedBytes ?? profile?.usedBytes ?? 0,
    totalBytes: usage?.totalBytes ?? profile?.totalVolumeBytes ?? 0,
    lastUpdateTime: usage?.lastUpdateTime,
    expiresAt: profile?.expiresAt,
    esimStatus: profile?.esimStatus,
    smdpStatus: profile?.smdpStatus,
  };
  usageCache.set(esimTranNo, { at: Date.now(), value });

  if (profile?.esimStatus) {
    await db
      .update(orders)
      .set({
        esimStatus: profile.esimStatus,
        smdpStatus: profile.smdpStatus,
        esimStatusUpdatedAt: new Date(),
      })
      .where(and(eq(orders.esimTranNo, esimTranNo), eq(orders.kind, 'ESIM')));
  }
  return value;
}

/** Top-ups stop being possible once the eSIM's validity has ended. */
const NON_TOPPABLE_STATUSES = new Set([
  'USED_EXPIRED',
  'UNUSED_EXPIRED',
  'CANCEL',
  'REVOKED',
  'REVOKE',
  'SUSPENDED',
]);

export function canTopUp(esimStatus: string | null | undefined): boolean {
  return !esimStatus || !NON_TOPPABLE_STATUSES.has(esimStatus);
}

const topUpCache = new Map<string, { at: number; codes: string[] }>();
const TOPUP_TTL_MS = 10 * 60 * 1000;

function matchesCountry(item: EsimPackage, countryCode: string): boolean {
  return item.countryCode.split(',').map((code) => code.trim()).includes(countryCode);
}

/**
 * Top-up plans the provider offers for this specific eSIM, priced with the
 * normal formula and stored so orders can reference them.
 */
export async function getTopUpOptions(orderId: string) {
  const details = await getEsimDetails(orderId);
  if (!details?.iccid || details.status !== 'DELIVERED') return [];

  let codes = topUpCache.get(orderId);
  if (!codes || Date.now() - codes.at > TOPUP_TTL_MS) {
    const result = await getEsimProvider().listPackages({
      type: 'TOPUP',
      iccid: details.iccid,
    });
    const pricing = await getPricingConfig();
    const offered = result.packages.filter((item) => matchesCountry(item, details.countryCode));
    const syncedAt = new Date();
    for (const item of offered) {
      await upsertPackage(db, { ...item, countryCode: details.countryCode }, 'TOPUP', pricing, syncedAt);
    }
    codes = { at: Date.now(), codes: offered.map((item) => item.providerPackageCode) };
    topUpCache.set(orderId, codes);
  }
  if (codes.codes.length === 0) return [];

  return db
    .select({
      id: packages.id,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      priceMnt: packages.priceMnt,
    })
    .from(packages)
    .where(
      and(
        inArray(packages.providerPackageCode, codes.codes),
        eq(packages.packageType, 'TOPUP'),
        eq(packages.isActive, true),
        eq(packages.providerAvailable, true),
      ),
    )
    .orderBy(packages.priceMnt);
}

export async function createTopUpCheckout(input: {
  orderId: string;
  packageId: string;
  idempotencyKey: string;
}): Promise<CheckoutOrderResult> {
  const details = await getEsimDetails(input.orderId);
  if (!details || details.status !== 'DELIVERED' || !canTopUp(details.esimStatus)) {
    return { kind: 'unavailable' };
  }
  const options = await getTopUpOptions(input.orderId);
  if (!options.some((option) => option.id === input.packageId)) {
    return { kind: 'unavailable' };
  }
  return createCheckoutOrder({
    kind: 'TOPUP',
    packageId: input.packageId,
    parentOrderId: input.orderId,
    customerPhone: details.customerPhone,
    customerEmail: details.customerEmail,
    idempotencyKey: input.idempotencyKey,
  });
}
