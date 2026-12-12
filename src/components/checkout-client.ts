import { defineMessages, type Locale } from '@/i18n/config';

const messages = defineMessages({
  mn: {
    orderFailed: 'Захиалга үүсгэж чадсангүй. Дахин оролдоно уу.',
    networkError: 'Сүлжээний алдаа гарлаа. Дахин оролдоно уу.',
  },
  en: {
    orderFailed: "We couldn't create your order. Please try again.",
    networkError: 'Network error. Please try again.',
  },
});

export function createIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export type CheckoutPostResult =
  | { ok: true; paymentUrl: string }
  | { ok: false; error: string; retryable: boolean };

/** Shared by the eSIM checkout and the top-up purchase buttons. */
export async function postCheckout(
  url: string,
  body: Record<string, unknown>,
  locale: Locale = 'mn',
): Promise<CheckoutPostResult> {
  const t = messages[locale];
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = (await response.json().catch(() => ({}))) as {
      paymentUrl?: string;
      error?: string;
      retryable?: boolean;
    };
    if (response.ok && result.paymentUrl) {
      return { ok: true, paymentUrl: result.paymentUrl };
    }
    return {
      ok: false,
      error: result.error ?? t.orderFailed,
      retryable: response.status === 429 || (result.retryable ?? false),
    };
  } catch (error) {
    console.error('Checkout request failed:', error);
    // Network failure: the server may have created the order, so keep the key.
    return { ok: false, error: t.networkError, retryable: true };
  }
}
