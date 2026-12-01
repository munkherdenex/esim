import type { CheckoutOrderResult } from './create-checkout-order';

/** Maps a checkout result to the JSON response the checkout forms expect. */
export function checkoutResponse(result: CheckoutOrderResult): Response {
  switch (result.kind) {
    case 'unavailable':
      return Response.json(
        { error: 'Энэ багц одоогоор худалдаанд байхгүй байна. Өөр багц сонгоно уу.', retryable: false },
        { status: 404 },
      );
    case 'in-progress':
      return Response.json(
        { error: 'Нэхэмжлэл үүсгэж байна. Хэдэн секундийн дараа дахин дарна уу.', retryable: true },
        { status: 409 },
      );
    case 'invoice-failed':
      return Response.json(
        { error: 'QPay нэхэмжлэл үүссэнгүй. Дахин оролдоно уу.', retryable: false },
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
