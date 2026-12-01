import { and, asc, count, desc, eq, ilike, inArray, max, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '@/db';
import { orderEvents, orders, packages } from '@/db/schema';
import type { OrderStatus } from '@/server/orders/state-machine';

const TZ = 'Asia/Ulaanbaatar';

export const ORDER_STATUSES: OrderStatus[] = [
  'PENDING_PAYMENT',
  'PAID',
  'PROVISIONING',
  'DELIVERED',
  'FAILED',
  'EXPIRED',
  'REFUNDED',
];

/** Revenue = paid orders (not refunded) whose payment landed in the window, in Ulaanbaatar time. */
async function revenueSince(startExpression: SQL) {
  const [row] = await db
    .select({
      revenue: sql<number>`coalesce(sum(${orders.priceMnt}), 0)::int`,
      orderCount: count(),
    })
    .from(orders)
    .where(
      and(
        sql`${orders.paidAt} >= ${startExpression}`,
        sql`${orders.status} <> 'REFUNDED'`,
      ),
    );
  return { revenue: Number(row?.revenue ?? 0), orderCount: Number(row?.orderCount ?? 0) };
}

export async function getDashboardStats() {
  const startOfDay = sql`(date_trunc('day', now() at time zone ${TZ}) at time zone ${TZ})`;
  const startOfMonth = sql`(date_trunc('month', now() at time zone ${TZ}) at time zone ${TZ})`;

  const [today, month, statusRows, lastSync] = await Promise.all([
    revenueSince(startOfDay),
    revenueSince(startOfMonth),
    db
      .select({ status: orders.status, total: count() })
      .from(orders)
      .groupBy(orders.status),
    db.select({ lastSyncedAt: max(packages.lastSyncedAt) }).from(packages),
  ]);

  const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<
    OrderStatus,
    number
  >;
  for (const row of statusRows) byStatus[row.status] = Number(row.total);

  return {
    today,
    month,
    byStatus,
    lastPackageSyncAt: lastSync[0]?.lastSyncedAt ?? null,
  };
}

export interface OrderListFilters {
  status?: OrderStatus;
  kind?: 'ESIM' | 'TOPUP';
  q?: string;
  page: number;
}

export const ORDERS_PAGE_SIZE = 50;

export async function listOrders(filters: OrderListFilters) {
  const conditions: (SQL | undefined)[] = [];
  if (filters.status) conditions.push(eq(orders.status, filters.status));
  if (filters.kind) conditions.push(eq(orders.kind, filters.kind));
  const q = filters.q?.trim();
  if (q) {
    const digits = q.replace(/[\s\-+]/g, '');
    const phone = digits.length === 11 && digits.startsWith('976') ? digits.slice(3) : digits;
    conditions.push(
      or(
        ilike(orders.publicCode, `%${q.replace(/[%_]/g, '')}%`),
        /^\d{4,}$/.test(phone)
          ? ilike(orders.customerPhone, `%${phone}%`)
          : eq(orders.customerPhone, phone),
        eq(orders.iccid, q),
        eq(orders.esimTranNo, q),
      ),
    );
  }
  const where = and(...conditions);

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: orders.id,
        publicCode: orders.publicCode,
        kind: orders.kind,
        status: orders.status,
        createdAt: orders.createdAt,
        customerPhone: orders.customerPhone,
        priceMnt: orders.priceMnt,
        countryCode: packages.countryCode,
        dataGb: packages.dataGb,
        validityDays: packages.validityDays,
      })
      .from(orders)
      .innerJoin(packages, eq(orders.packageId, packages.id))
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(ORDERS_PAGE_SIZE)
      .offset((filters.page - 1) * ORDERS_PAGE_SIZE),
    db.select({ total: count() }).from(orders).where(where),
  ]);

  return { rows, total: Number(totalRows[0]?.total ?? 0) };
}

export async function getRecentOrders(limit = 10) {
  return (await listOrders({ page: 1 })).rows.slice(0, limit);
}

export async function getOrderDetail(orderId: string) {
  const parent = alias(orders, 'parent');
  const [order] = await db
    .select({
      id: orders.id,
      publicCode: orders.publicCode,
      kind: orders.kind,
      status: orders.status,
      parentOrderId: orders.parentOrderId,
      parentPublicCode: parent.publicCode,
      customerPhone: orders.customerPhone,
      customerEmail: orders.customerEmail,
      priceMnt: orders.priceMnt,
      qpayInvoiceId: orders.qpayInvoiceId,
      qpayPaymentId: orders.qpayPaymentId,
      qpayPaidAmount: orders.qpayPaidAmount,
      providerOrderNo: orders.providerOrderNo,
      providerTransactionId: orders.providerTransactionId,
      esimTranNo: orders.esimTranNo,
      iccid: orders.iccid,
      lpaActivationCode: orders.lpaActivationCode,
      qrUrl: orders.qrUrl,
      esimStatus: orders.esimStatus,
      smdpStatus: orders.smdpStatus,
      esimStatusUpdatedAt: orders.esimStatusUpdatedAt,
      errorMessage: orders.errorMessage,
      expiresAt: orders.expiresAt,
      paymentCheckedAt: orders.paymentCheckedAt,
      fulfillmentAttempts: orders.fulfillmentAttempts,
      fulfillmentStartedAt: orders.fulfillmentStartedAt,
      paidAt: orders.paidAt,
      deliveredAt: orders.deliveredAt,
      deliveryEmailCompletedAt: orders.deliveryEmailCompletedAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      packageId: packages.id,
      packageCode: packages.providerPackageCode,
      packageName: packages.providerName,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      costUsd: packages.costUsd,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .leftJoin(parent, eq(orders.parentOrderId, parent.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return undefined;

  const [events, children] = await Promise.all([
    db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, orderId))
      .orderBy(asc(orderEvents.createdAt))
      .limit(500),
    db
      .select({
        id: orders.id,
        publicCode: orders.publicCode,
        status: orders.status,
        priceMnt: orders.priceMnt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.parentOrderId, orderId))
      .orderBy(desc(orders.createdAt)),
  ]);

  return { order, events, children };
}

export interface PackageFilters {
  country?: string;
  type: 'BASE' | 'TOPUP';
}

export async function listPackages(filters: PackageFilters) {
  return db
    .select()
    .from(packages)
    .where(
      and(
        eq(packages.packageType, filters.type),
        filters.country ? eq(packages.countryCode, filters.country) : undefined,
      ),
    )
    .orderBy(
      asc(packages.countryCode),
      desc(packages.providerAvailable),
      asc(packages.sortOrder),
      asc(packages.dataGb),
      asc(packages.validityDays),
    );
}

export async function countFailedOrders(): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(orders)
    .where(inArray(orders.status, ['FAILED']));
  return Number(row?.total ?? 0);
}
