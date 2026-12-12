'use client';

import { useState, useSyncExternalStore } from 'react';
import { defineMessages } from '@/i18n/config';
import { useLocale } from '@/i18n/locale-provider';
import { appleInstallLink, parseLpa } from '@/lib/lpa';

const messages = defineMessages({
  mn: {
    copied: 'Хуулсан',
    copy: 'Хуулах',
    appleLink: 'iPhone дээр нэг товшилтоор суулгах',
    appleLinkNote: 'iOS 17.4 ба түүнээс шинэ хувилбарт ажиллана',
    desktopTitle: 'Компьютер дээр нээсэн байна.',
    desktopDetail: 'eSIM суулгах утасныхаа камераар доорх QR кодыг уншуулаарай.',
    manualEntry: 'Кодыг гараар оруулах',
    smdpLabel: 'SM-DP+ хаяг (SM-DP+ Address)',
    activationLabel: 'Идэвхжүүлэх код (Activation Code)',
    lpaLabel: 'Бүтэн LPA код (Android)',
  },
  en: {
    copied: 'Copied',
    copy: 'Copy',
    appleLink: 'Install on iPhone in one tap',
    appleLinkNote: 'Works on iOS 17.4 and later',
    desktopTitle: 'You opened this on a computer.',
    desktopDetail: 'Scan the QR code below with the camera of the phone you want to install the eSIM on.',
    manualEntry: 'Enter the code manually',
    smdpLabel: 'SM-DP+ Address',
    activationLabel: 'Activation Code',
    lpaLabel: 'Full LPA code (Android)',
  },
});

function CopyField({ label, value }: { label: string; value: string }) {
  const t = messages[useLocale()];
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div>
      <p className="text-xs font-semibold text-faint">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-xl bg-field px-3 py-2.5 font-mono text-[13px] leading-5">
          {value}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="min-h-10 shrink-0 rounded-full border border-sage px-3 py-2 text-xs font-bold text-mint-ink hover:bg-mint"
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
    </div>
  );
}

type Platform = 'ios' | 'android' | 'desktop';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support tells them apart.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  return /Android/i.test(ua) ? 'android' : 'desktop';
}

const noSubscribe = () => () => {};

/**
 * One-tap iPhone install plus copyable manual-entry values. The layout adapts
 * to the device: the iPhone link only works on iOS, Android users need the
 * manual code, and on a computer the QR code is scanned with the phone.
 * Server render (platform unknown) matches the iOS layout.
 */
export function EsimActivationCode({ code }: { code: string }) {
  const t = messages[useLocale()];
  const parsed = parseLpa(code);
  const platform = useSyncExternalStore<Platform | null>(noSubscribe, detectPlatform, () => null);
  const showAppleLink = platform === null || platform === 'ios';
  return (
    <div className="space-y-4">
      {showAppleLink && (
        <>
          <a href={appleInstallLink(code)} className="btn-primary w-full" rel="noreferrer">
            {t.appleLink}
          </a>
          <p className="-mt-2 text-center text-xs text-faint">
            {t.appleLinkNote}
          </p>
        </>
      )}
      {platform === 'desktop' && (
        <p className="rounded-2xl bg-mint px-4 py-3 text-sm leading-6 text-mint-ink">
          <strong>{t.desktopTitle}</strong> {t.desktopDetail}
        </p>
      )}
      <details className="card p-4 sm:p-5" open={platform === 'android' || undefined}>
        {/* Negative margin keeps the card's spacing while the tap target grows to 44px; display stays list-item so the disclosure marker remains. */}
        <summary className="-my-3 min-h-11 cursor-pointer py-3 text-sm font-bold">{t.manualEntry}</summary>
        <div className="mt-4 space-y-3">
          {parsed && (
            <>
              <CopyField label={t.smdpLabel} value={parsed.smdpAddress} />
              <CopyField label={t.activationLabel} value={parsed.matchingId} />
            </>
          )}
          <CopyField label={t.lpaLabel} value={code} />
        </div>
      </details>
    </div>
  );
}
