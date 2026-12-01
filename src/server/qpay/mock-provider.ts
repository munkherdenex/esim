import { randomUUID } from 'node:crypto';
import type {
  CreateInvoiceInput,
  CreatedInvoice,
  InvoicePayment,
  PaymentProvider,
} from './types';

/**
 * Local stand-in for QPay. A payment exists once someone presses the mock
 * "pay" button on the payment page, which records MOCK_PAYMENT_CONFIRMED.
 */
export class MockPaymentProvider implements PaymentProvider {
  constructor(
    private readonly findMockPayment: (
      invoiceId: string,
    ) => Promise<{ amountMnt: number } | undefined>,
  ) {}

  async createInvoice(_input: CreateInvoiceInput): Promise<CreatedInvoice> {
    return {
      invoiceId: `mock-${randomUUID()}`,
      qrText: '',
      qrImage: '',
      shortUrl: undefined,
      urls: [],
    };
  }

  async checkPayment(invoiceId: string): Promise<InvoicePayment[]> {
    const payment = await this.findMockPayment(invoiceId);
    if (!payment) return [];
    return [
      {
        paymentId: `mock-payment-${invoiceId}`,
        status: 'PAID',
        amount: payment.amountMnt,
        currency: 'MNT',
      },
    ];
  }

  async cancelInvoice(): Promise<void> {}
}
