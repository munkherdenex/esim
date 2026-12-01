'use client';

import { useActionState, type ReactNode } from 'react';
import { initialActionState, type ActionState } from './action-state';

type Action = (previous: ActionState, formData: FormData) => Promise<ActionState>;

const variants = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700',
  secondary: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
  danger: 'bg-red-600 text-white hover:bg-red-500',
};

/** A single-button form that runs a server action and shows its result inline. */
export function ActionButton({
  action,
  label,
  pendingLabel = 'Working…',
  confirmMessage,
  variant = 'secondary',
  children,
}: {
  action: Action;
  label: string;
  pendingLabel?: string;
  confirmMessage?: string;
  variant?: keyof typeof variants;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);

  return (
    <form
      action={formAction}
      className="space-y-2"
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      {children}
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex min-h-9 items-center rounded-md px-3 text-sm font-medium transition disabled:opacity-60 ${variants[variant]}`}
      >
        {pending ? pendingLabel : label}
      </button>
      <ActionMessage state={state} />
    </form>
  );
}

export function ActionMessage({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-red-600">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className={`text-sm ${state.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
        {state.message}
      </p>
    );
  }
  return null;
}
