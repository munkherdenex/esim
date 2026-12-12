'use client';

import { useState, useSyncExternalStore } from 'react';
import { appleInstallLink, parseLpa } from '@/lib/lpa';

function CopyField({ label, value }: { label: string; value: string }) {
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
          className="shrink-0 rounded-full border border-sage px-3 py-2 text-xs font-bold text-mint-ink hover:bg-mint"
        >
          {copied ? 'Хуулсан' : 'Хуулах'}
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
  const parsed = parseLpa(code);
  const platform = useSyncExternalStore<Platform | null>(noSubscribe, detectPlatform, () => null);
  const showAppleLink = platform === null || platform === 'ios';
  return (
    <div className="space-y-4">
      {showAppleLink && (
        <>
          <a href={appleInstallLink(code)} className="btn-primary w-full" rel="noreferrer">
            iPhone дээр нэг товшилтоор суулгах
          </a>
          <p className="-mt-2 text-center text-xs text-faint">
            iOS 17.4 ба түүнээс шинэ хувилбарт ажиллана
          </p>
        </>
      )}
      {platform === 'desktop' && (
        <p className="rounded-2xl bg-mint px-4 py-3 text-sm leading-6 text-mint-ink">
          <strong>Компьютер дээр нээсэн байна.</strong> eSIM суулгах утасныхаа камераар доорх QR
          кодыг уншуулаарай.
        </p>
      )}
      <details className="card p-4 sm:p-5" open={platform === 'android' || undefined}>
        <summary className="cursor-pointer text-sm font-bold">Кодыг гараар оруулах</summary>
        <div className="mt-4 space-y-3">
          {parsed && (
            <>
              <CopyField label="SM-DP+ хаяг (SM-DP+ Address)" value={parsed.smdpAddress} />
              <CopyField label="Идэвхжүүлэх код (Activation Code)" value={parsed.matchingId} />
            </>
          )}
          <CopyField label="Бүтэн LPA код (Android)" value={code} />
        </div>
      </details>
    </div>
  );
}
