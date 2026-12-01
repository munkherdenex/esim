'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { formatPriceMnt } from '@/lib/catalog';
import { normalizeMongolianPhone } from '@/lib/phone';
import { createIdempotencyKey, postCheckout } from './checkout-client';

interface CheckoutFormProps {
  packageId: string;
  priceMnt: number;
}

export function CheckoutForm({ packageId, priceMnt }: CheckoutFormProps) {
  const router = useRouter();
  const idempotencyKey = useRef<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [compatibilityConfirmed, setCompatibilityConfirmed] = useState(false);
  const [refundPolicyAccepted, setRefundPolicyAccepted] = useState(false);
  const [phoneError, setPhoneError] = useState<string>();
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!normalizeMongolianPhone(customerPhone)) {
      setPhoneError('8 оронтой утасны дугаараа оруулна уу. Жишээ: 9911 2233');
      return;
    }
    setPhoneError(undefined);
    setSubmitting(true);
    setError(undefined);

    const result = await postCheckout('/api/checkout', {
      packageId,
      customerPhone,
      customerEmail,
      compatibilityConfirmed,
      refundPolicyAccepted,
      idempotencyKey: (idempotencyKey.current ??= createIdempotencyKey()),
    });
    if (result.ok) {
      router.push(result.paymentUrl);
      return;
    }
    // A definitive failure means the next attempt must be a new order.
    if (!result.retryable) idempotencyKey.current = null;
    setError(result.error);
    setSubmitting(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-ink-soft">
          Утасны дугаар <span className="text-[#bd583f]">*</span>
        </span>
        <input
          autoComplete="tel"
          inputMode="tel"
          maxLength={20}
          name="customerPhone"
          onChange={(event) => setCustomerPhone(event.target.value)}
          placeholder="9911 2233"
          required
          type="tel"
          value={customerPhone}
          aria-invalid={Boolean(phoneError)}
          aria-describedby="phone-help"
          className="input"
        />
        <span id="phone-help" className={`mt-1.5 block text-xs ${phoneError ? 'text-danger-ink' : 'text-faint'}`}>
          {phoneError ?? 'Захиалгаа дараа нь энэ дугаараар хайж олно.'}
        </span>
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-ink-soft">
          И-мэйл <span className="font-normal text-faint">(QR кодыг илгээх)</span>
        </span>
        <input
          autoComplete="email"
          inputMode="email"
          maxLength={254}
          name="customerEmail"
          onChange={(event) => setCustomerEmail(event.target.value)}
          placeholder="name@example.com"
          type="email"
          value={customerEmail}
          className="input"
        />
      </label>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e5ebe3] bg-canvas p-4">
        <input
          checked={compatibilityConfirmed}
          className="mt-0.5 size-5 shrink-0 accent-ink"
          onChange={(event) => setCompatibilityConfirmed(event.target.checked)}
          required
          type="checkbox"
        />
        <span className="text-sm leading-6 text-[#53665d]">
          <strong className="text-ink">Миний утас eSIM дэмждэг</strong>
          <span className="mt-1 block text-xs leading-5 text-[#7c8980]">
            *#06# залгахад EID дугаар гарч байвал дэмждэг.{' '}
            <Link href="/compatibility" target="_blank" className="font-semibold text-ink underline">
              Дэлгэрэнгүй шалгах
            </Link>
          </span>
        </span>
      </label>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#f0e3cc] bg-warn p-4">
        <input
          checked={refundPolicyAccepted}
          className="mt-0.5 size-5 shrink-0 accent-ink"
          onChange={(event) => setRefundPolicyAccepted(event.target.checked)}
          required
          type="checkbox"
        />
        <span className="text-sm leading-6 text-warn-ink">
          <strong>Буцаалтын нөхцөлийг зөвшөөрч байна</strong>
          <span className="mt-1 block text-xs leading-5">
            eSIM-ийг утсандаа суулгасны дараа буцаан олголт хийх боломжгүй.{' '}
            <Link href="/terms" target="_blank" className="font-semibold underline">
              Нөхцөл унших
            </Link>
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-danger px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      )}

      <button
        className="btn-primary w-full"
        disabled={!compatibilityConfirmed || !refundPolicyAccepted || submitting}
        type="submit"
      >
        {submitting ? 'Нэхэмжлэл үүсгэж байна…' : `${formatPriceMnt(priceMnt)} QPay-ээр төлөх`}
      </button>
    </form>
  );
}
