'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPriceMnt } from '@/lib/catalog';
import {
  customerStatusCopy,
  isOrderStatus,
  SETTLED_STATUSES,
  type OrderStatusValue,
} from '@/lib/order-status';
import { defineMessages } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';

const messages = defineMessages({
  mn: {
    checkFailed: 'Шалгаж чадсангүй. Түр хүлээгээд дахин оролдоно уу.',
    checkingPayment: 'Төлбөрийг шалгаж байна…',
    networkError: 'Сүлжээний алдаа гарлаа. Дахин оролдоно уу.',
    orderNumber: 'ЗАХИАЛГЫН ДУГААР',
    pollError: 'Төлөв шинэчлэхэд алдаа гарлаа. Дахин оролдож байна…',
    viewDetails: 'Дэлгэрэнгүй харах',
    viewEsim: 'eSIM харах, суулгах',
    orderAgain: 'Шинээр захиалах',
    payWithBankApp: 'Банкны аппаар төлөх',
    scanQr: 'Эсвэл өөр утаснаас QR уншуулах',
    qrAlt: 'QPay төлбөрийн QR код',
    payWithLink: 'QPay холбоосоор төлөх',
    checking: 'Шалгаж байна…',
    iHavePaid: 'Би төлсөн — шалгах',
    mockNotice: 'Хөгжүүлэлтийн горим: QPay mock. Доорх товч бодит төлбөр хийхгүй.',
    mockPay: 'Mock төлбөр хийх',
  },
  en: {
    checkFailed: "Couldn't check the payment. Please wait a moment and try again.",
    checkingPayment: 'Checking your payment…',
    networkError: 'Network error. Please try again.',
    orderNumber: 'ORDER NUMBER',
    pollError: "Couldn't refresh the status. Retrying…",
    viewDetails: 'View details',
    viewEsim: 'View and install eSIM',
    orderAgain: 'Order again',
    payWithBankApp: 'Pay with your bank app',
    scanQr: 'Or scan the QR code from another phone',
    qrAlt: 'QPay payment QR code',
    payWithLink: 'Pay via QPay link',
    checking: 'Checking…',
    iHavePaid: "I've paid — check now",
    mockNotice: 'Development mode: QPay mock. The button below makes no real payment.',
    mockPay: 'Make mock payment',
  },
});

interface InvoiceLink {
  name: string;
  description?: string;
  logo?: string;
  link: string;
}

interface PaymentStatusProps {
  publicCode: string;
  accessToken: string;
  kind: 'ESIM' | 'TOPUP';
  initialStatus: OrderStatusValue;
  priceMnt: number;
  expiresAt: string | null;
  qrImage: string | null;
  shortUrl: string | null;
  urls: InvoiceLink[];
  isMock: boolean;
  orderUrl: string;
  restartUrl: string;
}

/** Allows http(s) and bank-app custom schemes; blocks script-capable schemes. */
function isSafePaymentLink(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return true;
    return (
      !['javascript:', 'data:', 'vbscript:', 'file:', 'blob:'].includes(url.protocol) &&
      /^[a-z][a-z\d+.-]*:\/\/\S+$/i.test(value)
    );
  } catch {
    return false;
  }
}

function useCountdown(expiresAt: string | null): string | undefined {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!expiresAt) return undefined;
  const remaining = Math.max(0, new Date(expiresAt).getTime() - now);
  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function PaymentStatus(props: PaymentStatusProps) {
  const { publicCode, accessToken, kind } = props;
  const locale = useLocale();
  const t = messages[locale];
  const router = useRouter();
  const [status, setStatus] = useState(props.initialStatus);
  const [pollError, setPollError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string>();
  const countdown = useCountdown(status === 'PENDING_PAYMENT' ? props.expiresAt : null);

  const pollStatus = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(publicCode)}/status?t=${encodeURIComponent(accessToken)}`,
        { cache: 'no-store' },
      );
      if (!response.ok) {
        if (response.status !== 429) setPollError(true);
        return;
      }
      const result: { status?: unknown } = await response.json();
      if (isOrderStatus(result.status)) {
        setStatus(result.status);
        setPollError(false);
      }
    } catch {
      setPollError(true);
    }
  }, [accessToken, publicCode]);

  useEffect(() => {
    if (SETTLED_STATUSES.includes(status)) return;
    const interval = status === 'PENDING_PAYMENT' ? 4000 : 2500;
    const id = window.setInterval(() => void pollStatus(), interval);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void pollStatus();
    };
    // Customers come back from their bank app; refresh immediately.
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [pollStatus, status]);

  useEffect(() => {
    if (status === 'DELIVERED') router.replace(props.orderUrl);
  }, [status, router, props.orderUrl]);

  async function requestCheck(endpoint: string, body: Record<string, string>) {
    setChecking(true);
    setCheckMessage(undefined);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result: { error?: string } = await response.json().catch(() => ({}));
        setCheckMessage(result.error ?? t.checkFailed);
        return;
      }
      setCheckMessage(t.checkingPayment);
      window.setTimeout(() => void pollStatus(), 1500);
    } catch {
      setCheckMessage(t.networkError);
    } finally {
      setChecking(false);
    }
  }

  const qrImageSource = props.qrImage
    ? props.qrImage.startsWith('data:')
      ? props.qrImage
      : `data:image/png;base64,${props.qrImage}`
    : undefined;
  const safeShortUrl =
    props.shortUrl && isSafePaymentLink(props.shortUrl) ? props.shortUrl : null;
  const bankLinks = props.urls.filter((item) => isSafePaymentLink(item.link));
  const copy = customerStatusCopy(status, kind, locale);
  const tone =
    status === 'PENDING_PAYMENT'
      ? 'bg-warn text-warn-ink'
      : status === 'EXPIRED' || status === 'FAILED'
        ? 'bg-danger text-danger-ink'
        : 'bg-mint text-mint-ink';

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 rounded-2xl bg-field p-4">
        <div>
          <p className="eyebrow text-faint">{t.orderNumber}</p>
          <p className="mt-1 font-mono font-bold">{publicCode}</p>
        </div>
        <p className="text-lg font-bold">{formatPriceMnt(props.priceMnt)}</p>
      </div>

      <div aria-live="polite" className={`rounded-2xl px-4 py-4 ${tone}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">{copy.title}</p>
          {(status === 'PAID' || status === 'PROVISIONING') && (
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {countdown && <span className="font-mono text-sm tabular-nums">{countdown}</span>}
        </div>
        <p className="mt-1 text-sm leading-6">{copy.detail}</p>
        {pollError && (
          <p className="mt-2 text-xs">{t.pollError}</p>
        )}
      </div>

      {status === 'DELIVERED' && (
        <Link className="btn-primary w-full" href={props.orderUrl}>
          {kind === 'TOPUP' ? t.viewDetails : t.viewEsim}
        </Link>
      )}
      {(status === 'EXPIRED' || status === 'REFUNDED') && (
        <Link className="btn-primary w-full" href={props.restartUrl}>
          {t.orderAgain}
        </Link>
      )}

      {status === 'PENDING_PAYMENT' && (
        <div className="space-y-5">
          {bankLinks.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold text-[#53665d]">{t.payWithBankApp}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {bankLinks.map((item, index) => (
                  <a
                    key={`${item.name}-${index}`}
                    className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-[#dce4db] p-2 text-center text-[11px] font-semibold leading-tight text-ink-soft hover:bg-[#f6f8f3]"
                    href={item.link}
                    rel="noreferrer"
                    title={item.description}
                  >
                    {item.logo?.startsWith('https://') && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.logo} alt="" className="size-8 rounded-lg object-contain" loading="lazy" />
                    )}
                    <span className="line-clamp-2">{item.description || item.name}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {qrImageSource && (
            <div className="text-center">
              <p className="mb-2 text-sm font-semibold text-[#53665d]">
                {t.scanQr}
              </p>
              <div className="mx-auto grid size-56 place-items-center rounded-2xl border border-[#e5ebe3] bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={t.qrAlt} className="size-full object-contain" src={qrImageSource} />
              </div>
            </div>
          )}

          {safeShortUrl && (
            <a className="btn-secondary w-full" href={safeShortUrl} rel="noreferrer" target="_blank">
              {t.payWithLink}
            </a>
          )}

          <div className="border-t border-[#edf0eb] pt-5">
            <button
              type="button"
              className="btn-primary w-full"
              disabled={checking}
              onClick={() =>
                void requestCheck(`/api/orders/${encodeURIComponent(publicCode)}/check-payment`, {
                  accessToken,
                })
              }
            >
              {checking ? t.checking : t.iHavePaid}
            </button>
            {checkMessage && <p className="mt-2 text-center text-sm text-muted">{checkMessage}</p>}
          </div>

          {props.isMock && (
            <div className="rounded-2xl border border-dashed border-[#dce4db] p-4">
              <p className="mb-3 text-xs text-faint">
                {t.mockNotice}
              </p>
              <button
                className="btn-secondary w-full"
                disabled={checking}
                onClick={() => void requestCheck('/api/qpay/mock-pay', { publicCode, accessToken })}
                type="button"
              >
                {t.mockPay}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
