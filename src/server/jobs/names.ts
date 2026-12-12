export const FULFILL_ORDER_JOB = 'fulfill-esim-order';
export const DELIVERY_EMAIL_JOB = 'send-delivery-email';
export const RECONCILE_FULFILLMENTS_JOB = 'reconcile-esim-fulfillments';
export const VERIFY_PAYMENT_JOB = 'verify-qpay-payment';
export const EXPIRE_INVOICES_JOB = 'expire-pending-invoices';
export const PACKAGE_SYNC_JOB = 'sync-esim-packages';

/**
 * pg-boss v10 requires every queue to exist before jobs can be sent,
 * worked, or scheduled on it. Keep this list in sync with the names above.
 */
export const ALL_QUEUES = [
  FULFILL_ORDER_JOB,
  DELIVERY_EMAIL_JOB,
  RECONCILE_FULFILLMENTS_JOB,
  VERIFY_PAYMENT_JOB,
  EXPIRE_INVOICES_JOB,
  PACKAGE_SYNC_JOB,
] as const;
