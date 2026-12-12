'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { defineMessages } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';
import { formatDataGb, formatPriceMnt } from '@/lib/catalog';
import { createIdempotencyKey, postCheckout } from './checkout-client';

const messages = defineMessages({
  mn: {
    days: (days: number) => `${days} хоног`,
    topUp: 'Цэнэглэх',
  },
  en: {
    days: (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`,
    topUp: 'Top up',
  },
});

interface TopUpOption {
  id: string;
  dataGb: number;
  validityDays: number;
  priceMnt: number;
}

export function TopUpOptions({
  publicCode,
  accessToken,
  options,
}: {
  publicCode: string;
  accessToken?: string;
  options: TopUpOption[];
}) {
  const locale = useLocale();
  const t = messages[locale];
  const router = useRouter();
  const keys = useRef(new Map<string, string>());
  const [pendingId, setPendingId] = useState<string>();
  const [error, setError] = useState<string>();

  async function buy(packageId: string) {
    setPendingId(packageId);
    setError(undefined);
    let key = keys.current.get(packageId);
    if (!key) {
      key = createIdempotencyKey();
      keys.current.set(packageId, key);
    }
    const result = await postCheckout(
      `/api/my-esim/${encodeURIComponent(publicCode)}/topup`,
      { packageId, idempotencyKey: key, ...(accessToken ? { accessToken } : {}) },
      locale,
    );
    if (result.ok) {
      router.push(result.paymentUrl);
      return;
    }
    if (!result.retryable) keys.current.delete(packageId);
    setError(result.error);
    setPendingId(undefined);
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <div key={option.id} className="card flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-lg font-bold">{formatDataGb(option.dataGb)}</p>
              <p className="text-xs text-muted">{t.days(option.validityDays)} · {formatPriceMnt(option.priceMnt)}</p>
            </div>
            <button
              type="button"
              className="btn-primary min-h-10 px-4"
              disabled={pendingId !== undefined}
              onClick={() => void buy(option.id)}
            >
              {pendingId === option.id ? '…' : t.topUp}
            </button>
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-danger px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
