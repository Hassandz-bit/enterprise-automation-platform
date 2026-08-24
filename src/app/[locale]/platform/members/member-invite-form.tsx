"use client";

import { useActionState } from "react";
import { inviteMembershipAction, type ActionState } from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

export function MemberInviteForm({
  locale,
  organizationId,
}: {
  locale: Locale;
  organizationId: string;
}) {
  const copy = messages[locale];
  const [state, formAction, pending] = useActionState(
    inviteMembershipAction.bind(null, organizationId),
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="member-email">
          {copy.auth.email}
        </label>
        <input
          autoComplete="email"
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          id="member-email"
          name="email"
          required
          type="email"
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="member-role">
          Role
        </label>
        <select
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue="member"
          id="member-role"
          name="role_key"
        >
          <option value="member">Member</option>
          <option value="organization_admin">Organization Admin</option>
        </select>
      </div>
      <button
        className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : locale === "ar" ? "دعوة" : locale === "fr" ? "Inviter" : "Invite"}
      </button>
      {state.error ? (
        <p className="text-sm text-rose-700 sm:col-span-3" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
