'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { defineMessages } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';

const messages = defineMessages({
  mn: {
    notFound: 'Захиалга олдсонгүй.',
    networkError: 'Сүлжээний алдаа гарлаа. Дахин оролдоно уу.',
    orderCode: 'Захиалгын дугаар',
    phone: 'Захиалахдаа оруулсан утасны дугаар',
    searching: 'Хайж байна…',
    submit: 'Миний eSIM харах',
  },
  en: {
    notFound: 'Order not found.',
    networkError: 'Network error. Please try again.',
    orderCode: 'Order number',
    phone: 'Phone number used when ordering',
    searching: 'Searching…',
    submit: 'View my eSIM',
  },
});

export function MyEsimLookupForm({ initialCode = '' }: { initialCode?: string }) {
  const t = messages[useLocale()];
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(undefined);
    try {
      const response = await fetch('/api/my-esim/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, phone }),
      });
      const result: { url?: string; error?: string } = await response.json().catch(() => ({}));
      if (response.ok && result.url) {
        router.push(result.url);
        return;
      }
      setError(result.error ?? t.notFound);
    } catch {
      setError(t.networkError);
    }
    setSubmitting(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-ink-soft">{t.orderCode}</span>
        <input
          className="input font-mono uppercase"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="HB-XXXXXXXX"
          autoCapitalize="characters"
          autoComplete="off"
          required
          maxLength={20}
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-ink-soft">{t.phone}</span>
        <input
          className="input"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="9911 2233"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          maxLength={20}
        />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-danger px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={submitting}>
        {submitting ? t.searching : t.submit}
      </button>
    </form>
  );
}
