import type { Locale } from '@/i18n/config';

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

/** Customer-facing status copy in the visitor's language (Mongolian by default). */
export function customerStatusCopy(
  status: OrderStatusValue,
  kind: 'ESIM' | 'TOPUP',
  locale: Locale = 'mn',
): Copy {
  return locale === 'en' ? englishStatusCopy(status, kind) : mongolianStatusCopy(status, kind);
}

function mongolianStatusCopy(status: OrderStatusValue, kind: 'ESIM' | 'TOPUP'): Copy {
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

function englishStatusCopy(status: OrderStatusValue, kind: 'ESIM' | 'TOPUP'): Copy {
  const product = kind === 'TOPUP' ? 'top-up' : 'eSIM';
  switch (status) {
    case 'PENDING_PAYMENT':
      return {
        title: 'Waiting for payment',
        detail: 'This page updates automatically once you have paid.',
      };
    case 'PAID':
    case 'PROVISIONING':
      return {
        title: 'Payment confirmed',
        detail:
          kind === 'TOPUP'
            ? 'Adding data to your eSIM. This takes a few seconds.'
            : 'Preparing your eSIM. This usually takes less than a minute.',
      };
    case 'DELIVERED':
      return kind === 'TOPUP'
        ? { title: 'Top-up successful', detail: 'The extra data has been added to your eSIM.' }
        : { title: 'Your eSIM is ready', detail: 'Your QR code and install instructions are below.' };
    case 'FAILED':
      return {
        title: "We're checking your order",
        detail: `Your payment went through, but the ${product} was not issued automatically. Our team will look into it and contact you — your money is safe.`,
      };
    case 'EXPIRED':
      return {
        title: 'Invoice expired',
        detail: 'This invoice can no longer be paid. Please place a new order.',
      };
    case 'REFUNDED':
      return {
        title: 'Payment refunded',
        detail: 'The payment for this order has been refunded.',
      };
  }
}
