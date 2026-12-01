import { z } from 'zod';
import type {
  CreateInvoiceInput,
  CreatedInvoice,
  InvoicePayment,
  PaymentProvider,
} from './types';

// Reference: QPay Merchant API v2 (developer.qpay.mn, Postman export).
// Shapes of the token, invoice, empty payment-check and cancel responses were
// confirmed against merchant-sandbox.qpay.mn with the public test merchant.

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  // Documented as a Unix timestamp (seconds), not a duration.
  expires_in: z.number().positive(),
});

const invoiceResponseSchema = z.object({
  invoice_id: z.string().min(1),
  qr_text: z.string(),
  qr_image: z.string(),
  qPay_shortUrl: z.string().url().optional(),
  urls: z
    .array(
      z.object({
        name: z.string(),
        description: z.string().optional(),
        logo: z.string().optional(),
        link: z.string().min(1),
      }),
    )
    .default([]),
});

const amountSchema = z.union([
  z.number(),
  z
    .string()
    .regex(/^\d+(\.\d+)?$/)
    .transform(Number),
]);

/**
 * QPay's public docs do not publish an example of a paid row. This schema is
 * intentionally strict: a row missing any of these fields makes the check
 * throw (and the order stays unpaid) rather than being guessed at.
 */
const paymentRowSchema = z.object({
  payment_id: z.union([z.string().min(1), z.number()]).transform(String),
  payment_status: z.string().min(1),
  payment_amount: amountSchema,
  payment_currency: z.string().optional().nullable(),
});

const paymentCheckResponseSchema = z.object({
  count: z.number().int().nonnegative(),
  rows: z.array(z.unknown()),
});

export class QPayApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'QPayApiError';
  }
}

export class QPayClient implements PaymentProvider {
  private accessToken: string | undefined;
  private accessTokenExpiresAt = 0;
  private tokenRequest: Promise<string> | undefined;
  private readonly baseUrl: string;

  constructor(
    private readonly credentials: { clientId: string; clientSecret: string },
    private readonly invoiceCode: string,
    environment: 'sandbox' | 'production',
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.baseUrl =
      environment === 'sandbox'
        ? 'https://merchant-sandbox.qpay.mn'
        : 'https://merchant.qpay.mn';
  }

  async createInvoice(input: CreateInvoiceInput): Promise<CreatedInvoice> {
    const result = await this.request('POST', '/v2/invoice', {
      invoice_code: this.invoiceCode,
      sender_invoice_no: input.senderInvoiceNo,
      invoice_receiver_code: input.receiverCode,
      invoice_description: input.description,
      amount: input.amountMnt,
      callback_url: input.callbackUrl,
    });
    const parsed = invoiceResponseSchema.safeParse(result);
    if (!parsed.success) {
      throw new QPayApiError(
        `QPay invoice response did not match the expected schema: ${parsed.error.message}`,
      );
    }
    return {
      invoiceId: parsed.data.invoice_id,
      qrText: parsed.data.qr_text,
      qrImage: parsed.data.qr_image,
      shortUrl: parsed.data.qPay_shortUrl,
      urls: parsed.data.urls,
    };
  }

  async checkPayment(invoiceId: string): Promise<InvoicePayment[]> {
    const result = await this.request('POST', '/v2/payment/check', {
      object_type: 'INVOICE',
      object_id: invoiceId,
      offset: { page_number: 1, page_limit: 100 },
    });
    const parsed = paymentCheckResponseSchema.safeParse(result);
    if (!parsed.success) {
      throw new QPayApiError(
        `QPay payment-check response did not match the expected schema: ${parsed.error.message}`,
      );
    }

    return parsed.data.rows.map((row, index) => {
      const parsedRow = paymentRowSchema.safeParse(row);
      if (!parsedRow.success) {
        const keys =
          row && typeof row === 'object' ? Object.keys(row).join(', ') : typeof row;
        throw new QPayApiError(
          `QPay payment-check row ${index} has an unrecognised shape (fields: ${keys}); refusing to treat it as paid`,
        );
      }
      return {
        paymentId: parsedRow.data.payment_id,
        status: parsedRow.data.payment_status.toUpperCase(),
        amount: parsedRow.data.payment_amount,
        currency: parsedRow.data.payment_currency ?? undefined,
      };
    });
  }

  async cancelInvoice(invoiceId: string): Promise<void> {
    await this.request('DELETE', `/v2/invoice/${encodeURIComponent(invoiceId)}`);
  }

  private async request(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    let response = await this.send(method, path, body, await this.getAccessToken());
    // Docs: on 401/403 fetch a new token and retry the request at most once.
    if (response.status === 401 || response.status === 403) {
      this.accessToken = undefined;
      this.accessTokenExpiresAt = 0;
      response = await this.send(method, path, body, await this.getAccessToken());
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new QPayApiError(
        `QPay ${method} ${path} failed with HTTP ${response.status}${
          detail ? `: ${detail.slice(0, 300)}` : ''
        }`,
        response.status,
      );
    }
    const text = await response.text();
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch (error) {
      throw new QPayApiError(
        `QPay returned invalid JSON for ${path}: ${
          error instanceof Error ? error.message : 'unknown parse error'
        }`,
        response.status,
      );
    }
  }

  private send(
    method: string,
    path: string,
    body: unknown,
    accessToken: string,
  ): Promise<Response> {
    return this.fetcher(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.accessTokenExpiresAt - 60_000) {
      return this.accessToken;
    }
    this.tokenRequest ??= this.fetchAccessToken().finally(() => {
      this.tokenRequest = undefined;
    });
    return this.tokenRequest;
  }

  private async fetchAccessToken(): Promise<string> {
    const response = await this.fetcher(`${this.baseUrl}/v2/auth/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${this.credentials.clientId}:${this.credentials.clientSecret}`,
        ).toString('base64')}`,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new QPayApiError(
        `QPay token request failed with HTTP ${response.status}`,
        response.status,
      );
    }

    const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      throw new QPayApiError(
        `QPay token response did not match the expected schema: ${parsed.error.message}`,
        response.status,
      );
    }

    this.accessToken = parsed.data.access_token;
    const nowSeconds = Date.now() / 1000;
    // Tolerate a duration as well, in case a merchant config returns one.
    this.accessTokenExpiresAt =
      parsed.data.expires_in > nowSeconds
        ? parsed.data.expires_in * 1000
        : Date.now() + parsed.data.expires_in * 1000;
    return this.accessToken;
  }
}
