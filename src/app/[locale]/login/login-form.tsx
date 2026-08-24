"use client";

import { useActionState } from "react";
import { signInAction, type ActionState } from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

export function LoginForm({ locale, nextPath }: { locale: Locale; nextPath: string }) {
  const copy = messages[locale];
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input name="next" type="hidden" value={nextPath} />
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="email">
          {copy.auth.email}
        </label>
        <input
          autoComplete="email"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          id="email"
          name="email"
          required
          type="email"
        />
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="password">
          {copy.auth.password}
        </label>
        <input
          autoComplete="current-password"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          id="password"
          name="password"
          required
          type="password"
        />
      </div>
      {state.error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : copy.auth.submit}
      </button>
    </form>
  );
}
