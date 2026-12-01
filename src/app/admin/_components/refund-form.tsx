'use client';

import { useActionState } from 'react';
import { initialActionState, type ActionState } from './action-state';
import { ActionMessage } from './action-button';

export function RefundForm({
  action,
}: {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (!window.confirm('Record this order as refunded? This cannot be undone.')) {
          event.preventDefault();
        }
      }}
    >
      <label className="block text-xs font-medium text-slate-600">
        Refund note (how and when the money was returned)
        <textarea
          name="note"
          required
          minLength={3}
          maxLength={500}
          rows={2}
          placeholder="e.g. Refunded ₮14,500 via QPay merchant portal on 2026-12-01"
          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-9 items-center rounded-md border border-red-300 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Mark refunded'}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}
