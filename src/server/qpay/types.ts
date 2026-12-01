export interface QPayInvoiceLink {
  name: string;
  description?: string;
  logo?: string;
  link: string;
}

export interface CreateInvoiceInput {
  /** Our unique invoice number (the order id without dashes). */
  senderInvoiceNo: string;
  /** Shown to the payer in their bank app. */
  description: string;
  amountMnt: number;
  callbackUrl: string;
  /** Identifies the payer to QPay; we use the customer's phone number. */
  receiverCode: string;
}

export interface CreatedInvoice {
  invoiceId: string;
  qrText: string;
  qrImage: string;
  shortUrl?: string;
  urls: QPayInvoiceLink[];
}

export interface InvoicePayment {
  paymentId: string;
  /** QPay payment status, e.g. PAID. Anything else is treated as not paid. */
  status: string;
  amount: number;
  currency?: string;
}

export interface PaymentProvider {
  createInvoice(input: CreateInvoiceInput): Promise<CreatedInvoice>;
  /** Lists payments recorded against an invoice via POST /v2/payment/check. */
  checkPayment(invoiceId: string): Promise<InvoicePayment[]>;
  /** Cancels an unpaid invoice so it can no longer be paid. */
  cancelInvoice(invoiceId: string): Promise<void>;
}

export interface PaymentDecision {
  paid: boolean;
  /** The PAID payment row used to settle the order. */
  paymentId?: string;
  paidAmount: number;
  reason: 'paid' | 'no-payment' | 'underpaid' | 'wrong-currency';
}

/**
 * Decides whether an invoice is settled. Only rows whose status is exactly
 * PAID count, the total must cover the expected amount, and any currency
 * other than MNT is refused.
 */
export function evaluateInvoicePayments(
  payments: InvoicePayment[],
  expectedAmountMnt: number,
): PaymentDecision {
  const paidRows = payments.filter((payment) => payment.status === 'PAID');
  if (paidRows.length === 0) {
    return { paid: false, paidAmount: 0, reason: 'no-payment' };
  }
  if (paidRows.some((payment) => payment.currency && payment.currency !== 'MNT')) {
    return { paid: false, paidAmount: 0, reason: 'wrong-currency' };
  }
  const paidAmount = paidRows.reduce((sum, payment) => sum + payment.amount, 0);
  if (paidAmount + 0.001 < expectedAmountMnt) {
    return { paid: false, paidAmount, reason: 'underpaid' };
  }
  return {
    paid: true,
    paymentId: paidRows[0].paymentId,
    paidAmount,
    reason: 'paid',
  };
}
