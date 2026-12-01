import { describe, expect, it, vi } from 'vitest';
import { QPayApiError, QPayClient } from './qpay-client';
import { evaluateInvoicePayments } from './types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const tokenResponse = () =>
  jsonResponse({
    token_type: 'bearer',
    access_token: 'access-token',
    // Documented (and observed in sandbox) as a Unix timestamp in seconds.
    expires_in: Math.floor(Date.now() / 1000) + 86_400,
  });

function createClient(fetcher: typeof fetch) {
  return new QPayClient(
    { clientId: 'client', clientSecret: 'secret' },
    'TEST_INVOICE',
    'sandbox',
    fetcher,
  );
}

const invoiceInput = {
  senderInvoiceNo: 'order123',
  description: 'Holbo eSIM HB-ABCDEFGH',
  amountMnt: 35000,
  callbackUrl: 'https://holbo.test/api/qpay/callback?orderId=1&sig=x',
  receiverCode: '99112233',
};

describe('QPayClient', () => {
  it('creates a simple invoice with the documented six fields and reuses the token', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(
        jsonResponse({
          invoice_id: 'invoice-1',
          qr_text: 'qr-data',
          qr_image: 'base64-image',
          qPay_shortUrl: 'https://s.qpay.mn/abc',
          urls: [{ name: 'Khan bank', description: 'Хаан банк', logo: 'https://x/logo.png', link: 'khanbank://q?qPay_QRcode=1' }],
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ count: 0, rows: [] }));
    const client = createClient(fetcher);

    const invoice = await client.createInvoice(invoiceInput);
    await client.checkPayment(invoice.invoiceId);

    expect(invoice).toMatchObject({ invoiceId: 'invoice-1', shortUrl: 'https://s.qpay.mn/abc' });
    expect(fetcher).toHaveBeenCalledTimes(3);
    const [tokenUrl, tokenInit] = fetcher.mock.calls[0];
    expect(tokenUrl).toBe('https://merchant-sandbox.qpay.mn/v2/auth/token');
    expect(new Headers(tokenInit?.headers).get('Authorization')).toBe(
      `Basic ${Buffer.from('client:secret').toString('base64')}`,
    );
    const [invoiceUrl, invoiceInit] = fetcher.mock.calls[1];
    expect(invoiceUrl).toBe('https://merchant-sandbox.qpay.mn/v2/invoice');
    expect(JSON.parse(String(invoiceInit?.body))).toEqual({
      invoice_code: 'TEST_INVOICE',
      sender_invoice_no: 'order123',
      invoice_receiver_code: '99112233',
      invoice_description: 'Holbo eSIM HB-ABCDEFGH',
      amount: 35000,
      callback_url: invoiceInput.callbackUrl,
    });
    expect(JSON.parse(String(fetcher.mock.calls[2][1]?.body))).toEqual({
      object_type: 'INVOICE',
      object_id: 'invoice-1',
      offset: { page_number: 1, page_limit: 100 },
    });
  });

  it('refreshes the token once on 401 and retries the request', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(jsonResponse({ error: 'expired' }, 401))
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(jsonResponse({ count: 0, rows: [] }));
    await expect(createClient(fetcher).checkPayment('invoice-1')).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it('parses paid rows, accepting string amounts', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(
        jsonResponse({
          count: 1,
          paid_amount: 35000,
          rows: [
            {
              payment_id: 593744473409193,
              payment_status: 'PAID',
              payment_amount: '35000.00',
              payment_currency: 'MNT',
            },
          ],
        }),
      );
    await expect(createClient(fetcher).checkPayment('invoice-1')).resolves.toEqual([
      { paymentId: '593744473409193', status: 'PAID', amount: 35000, currency: 'MNT' },
    ]);
  });

  it('fails closed when a payment row has an unrecognised shape', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(jsonResponse({ count: 1, rows: [{ id: 'x', state: 'PAID' }] }));
    await expect(createClient(fetcher).checkPayment('invoice-1')).rejects.toThrowError(QPayApiError);
  });

  it('cancels an invoice with DELETE and tolerates an empty body', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(new Response('', { status: 200 }));
    await createClient(fetcher).cancelInvoice('invoice-1');
    expect(fetcher.mock.calls[1][0]).toBe('https://merchant-sandbox.qpay.mn/v2/invoice/invoice-1');
    expect(fetcher.mock.calls[1][1]?.method).toBe('DELETE');
  });
});

describe('evaluateInvoicePayments', () => {
  const paid = (amount: number, extra: Partial<{ status: string; currency: string }> = {}) => ({
    paymentId: `p-${amount}`,
    status: 'PAID',
    amount,
    currency: 'MNT',
    ...extra,
  });

  it('is unpaid without rows', () => {
    expect(evaluateInvoicePayments([], 35000)).toMatchObject({ paid: false, reason: 'no-payment' });
  });

  it('ignores rows that are not PAID', () => {
    expect(
      evaluateInvoicePayments([paid(35000, { status: 'NEW' }), paid(35000, { status: 'FAILED' })], 35000),
    ).toMatchObject({ paid: false, reason: 'no-payment' });
  });

  it('refuses an underpayment', () => {
    expect(evaluateInvoicePayments([paid(30000)], 35000)).toMatchObject({
      paid: false,
      reason: 'underpaid',
      paidAmount: 30000,
    });
  });

  it('refuses a foreign currency', () => {
    expect(evaluateInvoicePayments([paid(35000, { currency: 'USD' })], 35000)).toMatchObject({
      paid: false,
      reason: 'wrong-currency',
    });
  });

  it('accepts a full payment, including one split across rows', () => {
    expect(evaluateInvoicePayments([paid(35000)], 35000)).toMatchObject({ paid: true, paymentId: 'p-35000' });
    expect(evaluateInvoicePayments([paid(20000), paid(15000)], 35000)).toMatchObject({
      paid: true,
      paidAmount: 35000,
    });
  });
});
