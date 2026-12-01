'use client';

import { useActionState } from 'react';
import { formatPriceMnt } from '@/lib/catalog';
import { initialActionState, type ActionState } from './action-state';

export interface PackageRowData {
  id: string;
  providerPackageCode: string;
  providerName: string;
  countryCode: string;
  dataGb: number;
  validityDays: number;
  costUsd: number;
  priceMnt: number;
  priceOverridden: boolean;
  ipExport: string | null;
  networkSpeed: string | null;
  providerAvailable: boolean;
  supportsTopUp: boolean;
  validityStartsOnInstall: boolean;
  isActive: boolean;
  supportsChinaSocialApps: boolean;
  sortOrder: number;
}

const cell = 'px-2 py-2 align-middle';

/**
 * One editable table row. The inputs live in table cells and point at a form
 * in the last cell via the `form` attribute (a <form> cannot wrap a <tr>).
 */
export function PackageRow({
  item,
  action,
  marginPreview,
}: {
  item: PackageRowData;
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  marginPreview?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const formId = `package-${item.id}`;

  return (
    <tr className={item.providerAvailable ? 'hover:bg-slate-50' : 'bg-slate-50 text-slate-400'}>
      <td className={`${cell} pl-4 sm:pl-2`}>
        <input
          type="checkbox"
          name="isActive"
          form={formId}
          defaultChecked={item.isActive}
          disabled={!item.providerAvailable && !item.isActive}
          aria-label="Active"
          className="size-4 accent-slate-900"
        />
      </td>
      <td className={cell}>
        <div className="font-mono text-xs">{item.providerPackageCode}</div>
        <div className="text-xs text-slate-500">{item.providerName}</div>
        {!item.providerAvailable && (
          <div className="text-xs font-medium text-red-600">No longer offered by provider</div>
        )}
      </td>
      <td className={`${cell} whitespace-nowrap`}>
        {item.dataGb} GB · {item.validityDays}d
      </td>
      <td className={`${cell} text-right`}>${item.costUsd.toFixed(2)}</td>
      <td className={`${cell} whitespace-nowrap text-right`}>
        <div className="font-medium text-slate-900">{formatPriceMnt(item.priceMnt)}</div>
        {item.priceOverridden ? (
          <div className="text-[11px] font-medium text-orange-600">override</div>
        ) : (
          marginPreview && <div className="text-[11px] text-slate-400">{marginPreview}</div>
        )}
      </td>
      <td className={cell}>
        <input
          name="priceOverride"
          form={formId}
          inputMode="numeric"
          defaultValue={item.priceOverridden ? String(item.priceMnt) : ''}
          placeholder="auto"
          aria-label="Price override (MNT)"
          className="h-8 w-24 rounded-md border border-slate-300 px-2 text-sm"
        />
      </td>
      <td className={`${cell} text-xs`}>
        <span className={item.countryCode === 'CN' && item.ipExport && item.ipExport !== 'CN' ? 'font-semibold text-emerald-700' : ''}>
          {item.ipExport ?? '—'}
        </span>
        <div className="text-slate-400">{item.networkSpeed ?? ''}</div>
      </td>
      <td className={`${cell} text-xs`}>{item.validityStartsOnInstall ? 'Yes' : 'No'}</td>
      <td className={`${cell} text-xs`}>{item.supportsTopUp ? 'Yes' : 'No'}</td>
      <td className={cell}>
        {item.countryCode === 'CN' ? (
          <input
            type="checkbox"
            name="supportsChinaSocialApps"
            form={formId}
            defaultChecked={item.supportsChinaSocialApps}
            aria-label="Supports Google/Facebook/Instagram"
            className="size-4 accent-slate-900"
          />
        ) : (
          <span className="text-xs text-slate-400">n/a</span>
        )}
      </td>
      <td className={cell}>
        <input
          name="sortOrder"
          form={formId}
          type="number"
          step={1}
          defaultValue={item.sortOrder}
          aria-label="Sort order"
          className="h-8 w-16 rounded-md border border-slate-300 px-2 text-sm"
        />
      </td>
      <td className={`${cell} pr-4 sm:pr-2`}>
        <form id={formId} action={formAction} className="flex items-center gap-2">
          <button
            type="submit"
            disabled={pending}
            className="h-8 rounded-md bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {pending ? '…' : 'Save'}
          </button>
          {state.error && (
            <span role="alert" className="max-w-40 text-xs text-red-600">
              {state.error}
            </span>
          )}
          {state.ok && !pending && <span className="text-xs text-emerald-700">{state.message}</span>}
        </form>
      </td>
    </tr>
  );
}
