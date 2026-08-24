"use client";

import { useActionState } from "react";
import { createOrganizationAction, type ActionState } from "@/lib/auth/actions";
import { messages, type Locale } from "@/lib/i18n/config";

const initialState: ActionState = {};

export function OrganizationForm({ locale }: { locale: Locale }) {
  const copy = messages[locale];
  const [state, formAction, pending] = useActionState(
    createOrganizationAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="name">
          {locale === "ar" ? "اسم المؤسسة" : locale === "fr" ? "Nom de l’organisation" : "Organization name"}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          id="name"
          name="name"
          required
          type="text"
        />
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="slug">
          {locale === "ar" ? "المعرّف المختصر" : locale === "fr" ? "Identifiant court" : "Short identifier"}
        </label>
        <input
          className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          id="slug"
          name="slug"
          pattern="[a-z0-9][a-z0-9-]{1,62}[a-z0-9]"
          placeholder="example-org"
          required
          type="text"
        />
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="locale">
          {copy.shell.switchLanguage}
        </label>
        <select
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-200"
          defaultValue={locale}
          id="locale"
          name="locale"
        >
          <option value="ar">العربية</option>
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </div>
      {state.error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          {state.error}
        </p>
      ) : null}
      <button
        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        disabled={pending}
        type="submit"
      >
        {pending ? "…" : locale === "ar" ? "إنشاء المؤسسة" : locale === "fr" ? "Créer l’organisation" : "Create organization"}
      </button>
    </form>
  );
}
