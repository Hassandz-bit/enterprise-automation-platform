import { notFound } from "next/navigation";
import { hasPermission } from "@/lib/authz/authorization";
import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale = rawLocale as Locale;
  const copy = messages[locale];
  const context = await getTenantContext();
  const organizationId = String(context.currentOrganization.id);
  if (!hasPermission(context, {
    organizationId,
    permission: "settings.read",
    scope: { type: "organization", organizationId },
  })) notFound();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.navigation.home}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.settings}</h1>
      </header>
      <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="divide-y divide-slate-100">
          <div className="grid gap-2 py-3 sm:grid-cols-2">
            <dt className="text-sm text-slate-500">Foundation status</dt>
            <dd className="font-medium text-emerald-700">Ready for review</dd>
          </div>
          <div className="grid gap-2 py-3 sm:grid-cols-2">
            <dt className="text-sm text-slate-500">Organization ID</dt>
            <dd className="break-all font-mono text-xs">{String(context.currentOrganization.id)}</dd>
          </div>
          <div className="grid gap-2 py-3 sm:grid-cols-2">
            <dt className="text-sm text-slate-500">Locale</dt>
            <dd className="font-medium">{String(context.currentOrganization.default_locale ?? locale)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
