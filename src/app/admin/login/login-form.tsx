'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from '../actions';

const inputClass =
  'min-h-11 w-full rounded-xl border border-[#dce4db] px-3 outline-none focus:border-[#6d9b7d] focus:ring-2 focus:ring-[#6d9b7d]/15';

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <label className="block text-sm font-semibold">
        Username
        <input
          name="username"
          autoComplete="username"
          required
          defaultValue={state.username}
          className={`mt-1 ${inputClass}`}
        />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`mt-1 ${inputClass}`}
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-[#fff0ed] px-3 py-2 text-sm text-[#a54232]">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 w-full rounded-full bg-[#173b33] text-sm font-bold text-white hover:bg-[#245748] disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
