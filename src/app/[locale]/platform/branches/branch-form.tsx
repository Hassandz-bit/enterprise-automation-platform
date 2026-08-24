"use client";

import { useActionState } from "react";
import {
  createBranchAction,
  updateBranchAction,
  type ActionState,
} from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

type Branch = { id: string; name: string; slug: string };

export function BranchForm({
  locale,
  organizationId,
  branch,
}: {
  locale: Locale;
  organizationId: string;
  branch?: Branch;
}) {
  const copy = messages[locale];
  const action = branch
    ? updateBranchAction.bind(null, organizationId, branch.id)
    : createBranchAction.bind(null, organizationId);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={`${branch?.id ?? "new"}-branch-name`}>
          {copy.common.name}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={branch?.name ?? ""}
          id={`${branch?.id ?? "new"}-branch-name`}
          name="name"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={`${branch?.id ?? "new"}-branch-slug`}>
          {copy.common.slug}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={branch?.slug ?? ""}
          id={`${branch?.id ?? "new"}-branch-slug`}
          name="slug"
          pattern="[a-z0-9][a-z0-9-]{1,62}[a-z0-9]"
          required
        />
      </div>
      <button
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : branch ? copy.common.save : copy.common.create}
      </button>
      {state.error ? (
        <p className="text-sm text-rose-700 sm:col-span-3" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
