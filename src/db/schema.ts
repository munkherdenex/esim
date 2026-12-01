import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

export const orderStatus = pgEnum('order_status', [
  'PENDING_PAYMENT',
  'PAID',
  'PROVISIONING',
  'DELIVERED',
  'FAILED',
  'EXPIRED',
  'REFUNDED',
]);

/** A new eSIM profile, or a data top-up applied to an already delivered eSIM. */
export const orderKind = pgEnum('order_kind', ['ESIM', 'TOPUP']);

/** BASE packages create new eSIMs; TOPUP packages add data to an existing eSIM. */
export const packageType = pgEnum('package_type', ['BASE', 'TOPUP']);

export const packages = pgTable(
  'packages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerPackageCode: text('provider_package_code').notNull(),
    providerSlug: text('provider_slug'),
    providerName: text('provider_name').notNull(),
    packageType: packageType('package_type').notNull().default('BASE'),
    countryCode: text('country_code').notNull(),
    countryNameMn: text('country_name_mn'),
    dataGb: numeric('data_gb', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    validityDays: integer('validity_days').notNull(),
    costUsd: numeric('cost_usd', { precision: 12, scale: 4, mode: 'number' }).notNull(),
    priceMnt: integer('price_mnt').notNull(),
    priceOverridden: boolean('price_overridden').notNull().default(false),
    /** Country where data traffic exits (eSIM Access `ipExport`). Helps decide China social-app support. */
    ipExport: text('ip_export'),
    networkSpeed: text('network_speed'),
    supportsTopUp: boolean('supports_top_up').notNull().default(false),
    /** eSIM Access activeType 1: validity starts at installation instead of first network attach. */
    validityStartsOnInstall: boolean('validity_starts_on_install').notNull().default(false),
    supportsChinaSocialApps: boolean('supports_china_social_apps')
      .notNull()
      .default(false),
    isActive: boolean('is_active').notNull().default(false),
    /** False when the latest provider sync no longer lists this package; never sold in that state. */
    providerAvailable: boolean('provider_available').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('packages_provider_code_uq').on(table.providerPackageCode),
    index('packages_country_type_idx').on(table.countryCode, table.packageType),
  ],
);

export type QPayInvoiceLinkRecord = {
  name: string;
  description?: string;
  logo?: string;
  link: string;
};

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kind: orderKind('kind').notNull().default('ESIM'),
    /** For TOPUP orders: the delivered ESIM order being topped up. */
    parentOrderId: uuid('parent_order_id').references(
      (): AnyPgColumn => orders.id,
    ),
    publicCode: text('public_code').notNull(),
    accessTokenHash: text('access_token_hash').notNull(),
    accessTokenEncrypted: text('access_token_encrypted'),
    checkoutIdempotencyKeyHash: text('checkout_idempotency_key_hash').notNull(),
    /** Normalized 8-digit Mongolian mobile number. */
    customerPhone: text('customer_phone').notNull(),
    customerEmail: text('customer_email'),
    packageId: uuid('package_id')
      .notNull()
      .references(() => packages.id),
    priceMnt: integer('price_mnt').notNull(),
    status: orderStatus('status').notNull().default('PENDING_PAYMENT'),
    qpayInvoiceId: text('qpay_invoice_id'),
    qpayQrText: text('qpay_qr_text'),
    qpayQrImage: text('qpay_qr_image'),
    qpayShortUrl: text('qpay_short_url'),
    qpayUrls: jsonb('qpay_urls').$type<QPayInvoiceLinkRecord[]>(),
    qpayPaymentId: text('qpay_payment_id'),
    qpayPaidAmount: integer('qpay_paid_amount'),
    providerOrderNo: text('provider_order_no'),
    /** Our idempotency key sent to eSIM Access as `transactionId`. */
    providerTransactionId: text('provider_transaction_id').notNull(),
    /** eSIM Access `esimTranNo`; the provider's stable eSIM identifier (ICCIDs can be reused). */
    esimTranNo: text('esim_tran_no'),
    iccid: text('iccid'),
    lpaActivationCode: text('lpa_activation_code'),
    qrUrl: text('qr_url'),
    esimStatus: text('esim_status'),
    smdpStatus: text('smdp_status'),
    esimStatusUpdatedAt: timestamp('esim_status_updated_at', { withTimezone: true }),
    errorMessage: text('error_message'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    qpayInvoiceAttemptedAt: timestamp('qpay_invoice_attempted_at', {
      withTimezone: true,
    }),
    paymentCheckedAt: timestamp('payment_checked_at', { withTimezone: true }),
    fulfillmentAttempts: integer('fulfillment_attempts').notNull().default(0),
    /** Start of the current fulfillment window; reset when an admin retries. */
    fulfillmentStartedAt: timestamp('fulfillment_started_at', { withTimezone: true }),
    /** Short lease so only one worker talks to the provider for an order at a time. */
    fulfillmentLeaseUntil: timestamp('fulfillment_lease_until', { withTimezone: true }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    deliveryEmailCompletedAt: timestamp('delivery_email_completed_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('orders_public_code_uq').on(table.publicCode),
    uniqueIndex('orders_provider_transaction_id_uq').on(
      table.providerTransactionId,
    ),
    uniqueIndex('orders_qpay_invoice_id_uq').on(table.qpayInvoiceId),
    uniqueIndex('orders_qpay_payment_id_uq').on(table.qpayPaymentId),
    uniqueIndex('orders_checkout_idempotency_key_uq').on(
      table.checkoutIdempotencyKeyHash,
    ),
    index('orders_status_created_at_idx').on(table.status, table.createdAt),
    index('orders_customer_phone_idx').on(table.customerPhone),
    index('orders_provider_order_no_idx').on(table.providerOrderNo),
    index('orders_esim_tran_no_idx').on(table.esimTranNo),
    index('orders_parent_order_id_idx').on(table.parentOrderId),
  ],
);

export const orderEvents = pgTable(
  'order_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    message: text('message'),
    details: jsonb('details').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('order_events_order_created_at_idx').on(
      table.orderId,
      table.createdAt,
    ),
  ],
);

/** Raw eSIM Access webhook deliveries, deduplicated by `notifyId`. */
export const providerWebhookEvents = pgTable(
  'provider_webhook_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    notifyId: text('notify_id').notNull(),
    notifyType: text('notify_type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    orderId: uuid('order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    receivedAt: timestamp('received_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('provider_webhook_events_notify_id_uq').on(table.notifyId),
    index('provider_webhook_events_received_at_idx').on(table.receivedAt),
  ],
);

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const apiRateLimits = pgTable('api_rate_limits', {
  keyHash: text('key_hash').primaryKey(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  requestCount: integer('request_count').notNull().default(0),
});

export type OrderRecord = typeof orders.$inferSelect;
export type PackageRecord = typeof packages.$inferSelect;
