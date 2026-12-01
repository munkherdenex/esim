'use client';

import { useActionState, useState } from 'react';
import { formatPriceMnt } from '@/lib/catalog';
import { calculatePriceMnt } from '@/server/pricing/calculate-price';
import { saveSettingsAction } from '../actions';
import { ActionMessage } from './action-button';
import { initialActionState } from './action-state';
import { inputClass } from './ui';

interface SettingsValues {
  usdToMnt: string;
  markupPercent: string;
  roundingStepMnt: string;
  lowBalanceUsd: string;
}

const SAMPLE_COSTS = [1.25, 4.5, 8.2];

function preview(values: SettingsValues): string[] | undefined {
  try {
    return SAMPLE_COSTS.map(
      (costUsd) =>
        `$${costUsd.toFixed(2)} → ${formatPriceMnt(
          calculatePriceMnt({
            costUsd,
            usdToMnt: Number(values.usdToMnt),
            markupPercent: Number(values.markupPercent),
            roundingStepMnt: Number(values.roundingStepMnt),
          }),
        )}`,
    );
  } catch {
    return undefined;
  }
}

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const [state, formAction, pending] = useActionState(saveSettingsAction, initialActionState);
  const [values, setValues] = useState(initial);
  const samples = preview(values);

  const field = (
    name: keyof SettingsValues,
    label: string,
    hint: string,
    props: { step: string; min: string },
  ) => (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input
        name={name}
        type="number"
        required
        value={values[name]}
        onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
        className={`${inputClass} mt-1 w-full`}
        {...props}
      />
      <span className="mt-1 block text-xs text-slate-500">{hint}</span>
    </label>
  );

  return (
    <form
      action={formAction}
      className="space-y-5"
      onSubmit={(event) => {
        if (!window.confirm('Save settings and recalculate every package price without an override?')) {
          event.preventDefault();
        }
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {field('usdToMnt', 'USD → MNT rate', 'Tugriks per US dollar, e.g. 3450.', { step: '0.01', min: '0.01' })}
        {field('markupPercent', 'Markup %', 'Added on top of the converted cost, e.g. 35.', { step: '0.1', min: '0' })}
        {field('roundingStepMnt', 'Rounding step (₮)', 'Prices round up to a multiple of this, e.g. 500.', {
          step: '1',
          min: '1',
        })}
        {field('lowBalanceUsd', 'Low balance warning (USD)', 'Dashboard warns below this eSIM Access balance.', {
          step: '1',
          min: '0',
        })}
      </div>

      <div className="rounded-md bg-slate-50 p-3 text-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Preview</p>
        {samples ? (
          <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-slate-800">
            {samples.map((sample) => (
              <li key={sample}>{sample}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-slate-500">Enter valid values to see sample prices.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-9 rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {pending ? 'Saving…' : 'Save and reprice'}
        </button>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}
