"use client";

import { useActionState } from "react";
import { updateOrganizationAction, type ActionState } from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

type Organization = {
  id: string;
  name: string;
  default_locale: Locale;
};

export function OrganizationSettingsForm({
  locale,
  organization,
}: {
  locale: Locale;
  organization: Organization;
}) {
  const copy = messages[locale];
  const [state, formAction, pending] = useActionState(
    updateOrganizationAction.bind(null, organization.id),
    initialState,
  );

  return (
    <form action={formAction} className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="organization-name">
          {copy.common.name}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={organization.name}
          id="organization-name"
          name="name"
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="organization-locale">
          {copy.shell.switchLanguage}
        </label>
        <select
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={organization.default_locale}
          id="organization-locale"
          name="default_locale"
        >
          <option value="ar">العربية</option>
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </div>
      {state.error ? (
        <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : copy.common.save}
      </button>
    </form>
  );
}
