'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { formatPriceMnt } from '@/lib/catalog';
import { normalizeMongolianPhone } from '@/lib/phone';
import { defineMessages } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';
import { createIdempotencyKey, postCheckout } from './checkout-client';

const messages = defineMessages({
  mn: {
    phoneInvalid: '8 оронтой утасны дугаараа оруулна уу. Жишээ: 9911 2233',
    phoneLabel: 'Утасны дугаар',
    phoneHelp: 'Захиалгаа дараа нь энэ дугаараар хайж олно.',
    emailLabel: 'И-мэйл',
    emailHint: '(QR кодыг илгээх)',
    compatibilityTitle: 'Миний утас eSIM дэмждэг',
    compatibilityHint: '*#06# залгахад EID дугаар гарч байвал дэмждэг.',
    compatibilityLink: 'Дэлгэрэнгүй шалгах',
    refundTitle: 'Буцаалтын нөхцөлийг зөвшөөрч байна',
    refundHint: 'eSIM-ийг утсандаа суулгасны дараа буцаан олголт хийх боломжгүй.',
    refundLink: 'Нөхцөл унших',
    submitting: 'Нэхэмжлэл үүсгэж байна…',
    pay: (price: string) => `${price} QPay-ээр төлөх`,
  },
  en: {
    phoneInvalid: 'Enter your 8-digit phone number. Example: 9911 2233',
    phoneLabel: 'Phone number',
    phoneHelp: "You'll use this number to look up your order later.",
    emailLabel: 'Email',
    emailHint: '(we send the QR code here)',
    compatibilityTitle: 'My phone supports eSIM',
    compatibilityHint: 'If dialling *#06# shows an EID number, it does.',
    compatibilityLink: 'Check in detail',
    refundTitle: 'I accept the refund policy',
    refundHint: 'Refunds are not possible once the eSIM is installed on your phone.',
    refundLink: 'Read the terms',
    submitting: 'Creating invoice…',
    pay: (price: string) => `Pay ${price} with QPay`,
  },
});

interface CheckoutFormProps {
  packageId: string;
  priceMnt: number;
}

export function CheckoutForm({ packageId, priceMnt }: CheckoutFormProps) {
  const locale = useLocale();
  const t = messages[locale];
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
      setPhoneError(t.phoneInvalid);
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
    }, locale);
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
          {t.phoneLabel} <span className="text-[#bd583f]">*</span>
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
          {phoneError ?? t.phoneHelp}
        </span>
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-semibold text-ink-soft">
          {t.emailLabel} <span className="font-normal text-faint">{t.emailHint}</span>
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
          <strong className="text-ink">{t.compatibilityTitle}</strong>
          <span className="mt-1 block text-xs leading-5 text-[#7c8980]">
            {t.compatibilityHint}{' '}
            <Link href="/compatibility" target="_blank" className="font-semibold text-ink underline">
              {t.compatibilityLink}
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
          <strong>{t.refundTitle}</strong>
          <span className="mt-1 block text-xs leading-5">
            {t.refundHint}{' '}
            <Link href="/terms" target="_blank" className="font-semibold underline">
              {t.refundLink}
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
        {submitting ? t.submitting : t.pay(formatPriceMnt(priceMnt))}
      </button>
    </form>
  );
}
