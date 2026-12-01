import { and, eq } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from '@/db';
import { orderEvents, orders } from '@/db/schema';
import { MockPaymentProvider } from './mock-provider';
import { QPayClient } from './qpay-client';
import type { PaymentProvider } from './types';

let provider: PaymentProvider | undefined;

/** One instance per process so the QPay access token is cached and reused. */
export function getPaymentProvider(): PaymentProvider {
  if (provider) return provider;

  if (env.QPAY_PROVIDER === 'qpay') {
    if (!env.QPAY_CLIENT_ID || !env.QPAY_CLIENT_SECRET || !env.QPAY_INVOICE_CODE) {
      throw new Error('QPay credentials and invoice code are required');
    }
    provider = new QPayClient(
      { clientId: env.QPAY_CLIENT_ID, clientSecret: env.QPAY_CLIENT_SECRET },
      env.QPAY_INVOICE_CODE,
      env.QPAY_ENVIRONMENT,
    );
    return provider;
  }

  provider = new MockPaymentProvider(async (invoiceId) => {
    const [row] = await db
      .select({ priceMnt: orders.priceMnt })
      .from(orders)
      .innerJoin(orderEvents, eq(orderEvents.orderId, orders.id))
      .where(
        and(
          eq(orders.qpayInvoiceId, invoiceId),
          eq(orderEvents.type, 'MOCK_PAYMENT_CONFIRMED'),
        ),
      )
      .limit(1);
    return row ? { amountMnt: row.priceMnt } : undefined;
  });
  return provider;
}

export type * from './types';
export { evaluateInvoicePayments } from './types';
