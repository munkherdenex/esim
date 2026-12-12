import { defineMessages, type Locale } from '@/i18n/config';
import type { CheckoutOrderResult } from './create-checkout-order';

const messages = defineMessages({
  mn: {
    unavailable: 'Энэ багц одоогоор худалдаанд байхгүй байна. Өөр багц сонгоно уу.',
    inProgress: 'Нэхэмжлэл үүсгэж байна. Хэдэн секундийн дараа дахин дарна уу.',
    invoiceFailed: 'QPay нэхэмжлэл үүссэнгүй. Дахин оролдоно уу.',
  },
  en: {
    unavailable: 'This package is not available right now. Please choose another one.',
    inProgress: 'Your invoice is being created. Please tap again in a few seconds.',
    invoiceFailed: "The QPay invoice couldn't be created. Please try again.",
  },
});

/** Maps a checkout result to the JSON response the checkout forms expect. */
export function checkoutResponse(result: CheckoutOrderResult, locale: Locale = 'mn'): Response {
  const t = messages[locale];
  switch (result.kind) {
    case 'unavailable':
      return Response.json(
        { error: t.unavailable, retryable: false },
        { status: 404 },
      );
    case 'in-progress':
      return Response.json(
        { error: t.inProgress, retryable: true },
        { status: 409 },
      );
    case 'invoice-failed':
      return Response.json(
        { error: t.invoiceFailed, retryable: false },
        { status: 502 },
      );
    case 'created':
    case 'existing': {
      const params = new URLSearchParams({ t: result.accessToken });
      return Response.json({
        paymentUrl: `/payment/${encodeURIComponent(result.publicCode)}?${params}`,
      });
    }
  }
}
