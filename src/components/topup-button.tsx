'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatDataGb, formatPriceMnt } from '@/lib/catalog';
import { createIdempotencyKey, postCheckout } from './checkout-client';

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
              <p className="text-xs text-muted">{option.validityDays} хоног · {formatPriceMnt(option.priceMnt)}</p>
            </div>
            <button
              type="button"
              className="btn-primary min-h-10 px-4"
              disabled={pendingId !== undefined}
              onClick={() => void buy(option.id)}
            >
              {pendingId === option.id ? '…' : 'Цэнэглэх'}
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
