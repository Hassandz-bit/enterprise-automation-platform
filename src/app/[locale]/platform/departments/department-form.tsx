"use client";

import { useActionState } from "react";
import {
  createDepartmentAction,
  updateDepartmentAction,
  type ActionState,
} from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

type Branch = { id: string; name: string };
type Department = { id: string; name: string; slug: string; branch_id: string };

export function DepartmentForm({
  locale,
  organizationId,
  branches,
  department,
}: {
  locale: Locale;
  organizationId: string;
  branches: Branch[];
  department?: Department;
}) {
  const copy = messages[locale];
  const action = department
    ? updateDepartmentAction.bind(null, organizationId, department.id)
    : createDepartmentAction.bind(null, organizationId);
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={`${department?.id ?? "new"}-department-name`}>
          {copy.common.name}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={department?.name ?? ""}
          id={`${department?.id ?? "new"}-department-name`}
          name="name"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={`${department?.id ?? "new"}-department-slug`}>
          {copy.common.slug}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={department?.slug ?? ""}
          id={`${department?.id ?? "new"}-department-slug`}
          name="slug"
          pattern="[a-z0-9][a-z0-9-]{1,62}[a-z0-9]"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={`${department?.id ?? "new"}-department-branch`}>
          {copy.common.branch}
        </label>
        <select
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={department?.branch_id ?? branches[0]?.id ?? ""}
          id={`${department?.id ?? "new"}-department-branch`}
          name="branch_id"
          required
        >
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      </div>
      <button
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending || branches.length === 0}
        type="submit"
      >
        {pending ? "…" : department ? copy.common.save : copy.common.create}
      </button>
      {state.error ? (
        <p className="text-sm text-rose-700 sm:col-span-4" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
