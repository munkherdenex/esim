import { and, asc, eq, gt, isNotNull, isNull, lt, lte, or } from 'drizzle-orm';
import { db } from '@/db';
import { orders } from '@/db/schema';
import { env } from '@/lib/env';
import { evaluateInvoicePayments, getPaymentProvider } from '@/server/qpay';
import { enqueueFulfillment, enqueueVerifyPayment } from '@/server/jobs/client';
import { errorMessage, logOrderEvent, transitionOrder } from './events';

export type VerificationSource = 'callback' | 'customer' | 'sweep' | 'expiry' | 'admin' | 'mock';

export type VerificationOutcome = 'paid' | 'not-paid' | 'skipped';

/**
 * The only path to PAID. Asks QPay for the invoice's payments and settles the
 * order when a PAID payment covers the price. Safe to run concurrently and
 * repeatedly: the status transition is conditional and qpay_payment_id is unique.
 */
export async function verifyOrderPayment(
  orderId: string,
  source: VerificationSource,
): Promise<VerificationOutcome> {
  const [order] = await db
    .select({
      id: orders.id,
      status: orders.status,
      qpayInvoiceId: orders.qpayInvoiceId,
      priceMnt: orders.priceMnt,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (
    !order ||
    !order.qpayInvoiceId ||
    (order.status !== 'PENDING_PAYMENT' && order.status !== 'EXPIRED')
  ) {
    return 'skipped';
  }

  const checkedAt = new Date();
  let payments;
  try {
    payments = await getPaymentProvider().checkPayment(order.qpayInvoiceId);
  } catch (error) {
    await logOrderEvent(db, orderId, 'QPAY_PAYMENT_CHECK_FAILED', 'Payment check request failed', {
      source,
      provider: env.QPAY_PROVIDER,
      endpoint: 'POST /v2/payment/check',
      error: errorMessage(error),
    });
    throw error;
  }

  const decision = evaluateInvoicePayments(payments, order.priceMnt);
  const settled = await db.transaction(async (transaction) => {
    await transaction
      .update(orders)
      .set({ paymentCheckedAt: checkedAt })
      .where(eq(orders.id, orderId));

    // Routine sweeps that find nothing would flood the audit log.
    if (source !== 'sweep' || decision.reason !== 'no-payment') {
      await logOrderEvent(
        transaction,
        orderId,
        'QPAY_PAYMENT_CHECKED',
        decision.paid ? 'Payment confirmed by QPay' : `Payment not settled (${decision.reason})`,
        {
          source,
          provider: env.QPAY_PROVIDER,
          endpoint: 'POST /v2/payment/check',
          rowCount: payments.length,
          statuses: payments.map((payment) => payment.status),
          paidAmount: decision.paidAmount,
          expectedAmount: order.priceMnt,
        },
      );
    }
    if (!decision.paid) return false;

    const previous = await transitionOrder(transaction, {
      orderId,
      to: 'PAID',
      where: isNull(orders.qpayPaymentId),
      set: {
        qpayPaymentId: decision.paymentId,
        qpayPaidAmount: Math.round(decision.paidAmount),
        paidAt: checkedAt,
        fulfillmentStartedAt: checkedAt,
        errorMessage: null,
      },
      details: { paymentId: decision.paymentId, source },
      message:
        order.status === 'EXPIRED'
          ? 'EXPIRED → PAID (late payment confirmed by QPay)'
          : undefined,
    });
    return previous !== undefined;
  });

  if (!settled) return decision.paid ? 'skipped' : 'not-paid';

  try {
    await enqueueFulfillment(orderId);
  } catch (error) {
    // The reconcile sweep re-enqueues PAID orders every minute.
    await logOrderEvent(db, orderId, 'FULFILLMENT_ENQUEUE_FAILED', 'Could not enqueue fulfillment; the sweep will retry', {
      error: errorMessage(error),
    });
  }
  return 'paid';
}

/**
 * Safety net for lost callbacks: re-checks unpaid invoices every few minutes.
 * QPay asks merchants not to poll aggressively, so this is deliberately slow.
 */
export async function sweepPendingPayments(): Promise<number> {
  const now = Date.now();
  const due = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.status, 'PENDING_PAYMENT'),
        isNotNull(orders.qpayInvoiceId),
        lt(orders.createdAt, new Date(now - 2 * 60_000)),
        gt(orders.expiresAt, new Date(now)),
        or(
          isNull(orders.paymentCheckedAt),
          lt(orders.paymentCheckedAt, new Date(now - 3 * 60_000)),
        ),
      ),
    )
    .orderBy(asc(orders.createdAt))
    .limit(100);

  for (const order of due) {
    await enqueueVerifyPayment(order.id, 'sweep');
  }
  return due.length;
}

/** If QPay is unreachable we keep trying; after this long we expire anyway. */
const MAX_EXPIRY_DELAY_MS = 2 * 60 * 60 * 1000;

/**
 * Expires unpaid invoices. Each order gets one last payment check first so a
 * payment made in the final seconds is never thrown away, and the QPay invoice
 * is cancelled so it cannot be paid after we stop honouring it.
 */
export async function expirePendingInvoices(): Promise<number> {
  const now = new Date();
  const due = await db
    .select({
      id: orders.id,
      qpayInvoiceId: orders.qpayInvoiceId,
      expiresAt: orders.expiresAt,
    })
    .from(orders)
    .where(and(eq(orders.status, 'PENDING_PAYMENT'), lte(orders.expiresAt, now)))
    .orderBy(asc(orders.expiresAt))
    .limit(50);

  let expired = 0;
  for (const order of due) {
    if (order.qpayInvoiceId) {
      try {
        const outcome = await verifyOrderPayment(order.id, 'expiry');
        if (outcome !== 'not-paid') continue;
      } catch (error) {
        const overdue =
          order.expiresAt && now.getTime() - order.expiresAt.getTime() > MAX_EXPIRY_DELAY_MS;
        console.error(`Final payment check failed for order ${order.id}:`, error);
        if (!overdue) continue;
      }
    }

    const changed = await db.transaction((transaction) =>
      transitionOrder(transaction, {
        orderId: order.id,
        to: 'EXPIRED',
        from: ['PENDING_PAYMENT'],
        details: { expiredAt: now.toISOString() },
      }),
    );
    if (!changed) continue;
    expired += 1;

    if (order.qpayInvoiceId) {
      try {
        await getPaymentProvider().cancelInvoice(order.qpayInvoiceId);
        await logOrderEvent(db, order.id, 'QPAY_INVOICE_CANCELLED', 'Unpaid QPay invoice cancelled', {
          endpoint: 'DELETE /v2/invoice/{invoice_id}',
          invoiceId: order.qpayInvoiceId,
        });
      } catch (error) {
        await logOrderEvent(db, order.id, 'QPAY_INVOICE_CANCEL_FAILED', 'Could not cancel the QPay invoice; a late payment will still be honoured', {
          error: errorMessage(error),
        });
      }
    }
  }
  return expired;
}

