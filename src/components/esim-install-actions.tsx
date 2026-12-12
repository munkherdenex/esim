'use client';

import { useSyncExternalStore } from 'react';

type Platform = 'ios' | 'android' | 'desktop';

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as Mac; touch support distinguishes it.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

const subscribe = () => () => {};

/**
 * Most customers buy on the same phone they will install the eSIM on, where a
 * QR code on screen cannot be scanned. iOS 17.4+ supports Apple's official
 * universal link that opens eSIM installation directly.
 */
export function EsimInstallActions({ activationCode }: { activationCode: string }) {
  const platform = useSyncExternalStore<Platform | null>(subscribe, detectPlatform, () => null);
  const appleInstallUrl = `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${encodeURIComponent(activationCode)}`;

  if (platform === null) return null;

  if (platform === 'ios') {
    return (
      <div className="rounded-2xl border border-[#cfe3d6] bg-white p-4 sm:p-5">
        <a
          href={appleInstallUrl}
          className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#173b33] px-5 text-sm font-bold text-white transition hover:bg-[#245748]"
        >
          <span aria-hidden="true"></span> iPhone дээр шууд суулгах
        </a>
        <p className="mt-2.5 text-center text-xs leading-5 text-[#718078]">
          iOS 17.4 болон түүнээс дээш хувилбарт ажиллана. Ажиллахгүй бол доорх LPA кодыг ашиглана уу.
        </p>
      </div>
    );
  }

  if (platform === 'android') {
    return (
      <p className="rounded-2xl border border-[#cfe3d6] bg-white p-4 text-sm leading-6 text-[#40564d]">
        <strong>Энэ утсан дээрээ суулгах бол:</strong> доорх LPA кодыг хуулаад, Тохиргоо → Сүлжээ ба
        интернет → SIM → eSIM нэмэх → <em>Өөр аргаар нэмэх / Код оруулах</em> хэсэгт буулгана.
      </p>
    );
  }

  return (
    <p className="rounded-2xl border border-[#cfe3d6] bg-white p-4 text-sm leading-6 text-[#40564d]">
      <strong>Компьютер дээр нээсэн байна.</strong> eSIM суулгах утасныхаа камераар доорх QR кодыг
      уншуулаарай.
    </p>
  );
}
