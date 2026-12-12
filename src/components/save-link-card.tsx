'use client';

import { useState } from 'react';

/**
 * The private page URL is the customer's only way back to their eSIM,
 * so make saving it an explicit, one-tap action.
 */
export function SaveLinkCard({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  async function copyLink() {
    const url = window.location.href;
    try {
      if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ title: 'Миний Holbo eSIM', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setState('copied');
      window.setTimeout(() => setState('idle'), 2500);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setState('error');
    }
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-[#f1dcc4] bg-[#fffaf3] sm:flex-row sm:items-center sm:justify-between ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-base">
          🔖
        </span>
        <p className="text-sm leading-5 text-[#6d5530]">
          <span className="block font-bold text-[#5a4423]">Энэ хуудасны холбоосыг хадгалаарай</span>
          Таны eSIM зөвхөн энэ хувийн холбоосоор нээгдэнэ. Хэнтэй ч бүү хуваалцаарай.
        </p>
      </div>
      <button
        type="button"
        onClick={() => void copyLink()}
        className="min-h-10 shrink-0 rounded-full bg-[#173b33] px-4 text-sm font-bold text-white transition hover:bg-[#245748]"
      >
        {state === 'copied' ? 'Хуулагдлаа ✓' : state === 'error' ? 'Хаягийн мөрөөс хуулна уу' : 'Холбоос хадгалах'}
      </button>
    </div>
  );
}
