export type OrderStatusValue =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROVISIONING'
  | 'DELIVERED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUNDED';

export const ORDER_STATUSES: readonly OrderStatusValue[] = [
  'PENDING_PAYMENT',
  'PAID',
  'PROVISIONING',
  'DELIVERED',
  'FAILED',
  'EXPIRED',
  'REFUNDED',
];

export function isOrderStatus(value: unknown): value is OrderStatusValue {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** Statuses after which the page no longer needs to poll. */
export const SETTLED_STATUSES: readonly OrderStatusValue[] = [
  'DELIVERED',
  'FAILED',
  'EXPIRED',
  'REFUNDED',
];

type Copy = { title: string; detail: string };

export function customerStatusCopy(
  status: OrderStatusValue,
  kind: 'ESIM' | 'TOPUP',
): Copy {
  const product = kind === 'TOPUP' ? 'цэнэглэлт' : 'eSIM';
  switch (status) {
    case 'PENDING_PAYMENT':
      return {
        title: 'Төлбөр хүлээж байна',
        detail: 'Төлбөрөө хийсний дараа энэ хуудас автоматаар шинэчлэгдэнэ.',
      };
    case 'PAID':
    case 'PROVISIONING':
      return {
        title: 'Төлбөр баталгаажлаа',
        detail:
          kind === 'TOPUP'
            ? 'Таны eSIM-д дата нэмж байна. Хэдхэн секунд хүлээнэ үү.'
            : 'Таны eSIM-ийг бэлдэж байна. Ихэвчлэн 1 минут хүрэхгүй хугацаа шаардана.',
      };
    case 'DELIVERED':
      return kind === 'TOPUP'
        ? { title: 'Цэнэглэлт амжилттай', detail: 'Нэмэлт дата таны eSIM-д орлоо.' }
        : { title: 'Таны eSIM бэлэн боллоо', detail: 'QR код болон суулгах заавар доор байна.' };
    case 'FAILED':
      return {
        title: 'Бид захиалгыг шалгаж байна',
        detail: `Төлбөр баталгаажсан ч ${product} автоматаар гарсангүй. Манай баг шалгаад тантай холбогдоно — мөнгө тань алга болохгүй.`,
      };
    case 'EXPIRED':
      return {
        title: 'Нэхэмжлэлийн хугацаа дууссан',
        detail: 'Энэ нэхэмжлэлээр төлбөр хийх боломжгүй. Шинээр захиалга үүсгэнэ үү.',
      };
    case 'REFUNDED':
      return {
        title: 'Төлбөрийг буцаасан',
        detail: 'Энэ захиалгын төлбөрийг буцаан олгосон.',
      };
  }
}
