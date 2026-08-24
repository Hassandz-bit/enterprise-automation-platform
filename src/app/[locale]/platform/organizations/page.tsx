import { notFound } from "next/navigation";
import { hasPermission } from "@/lib/authz/authorization";
import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { OrganizationSettingsForm } from "./organization-settings-form";

export default async function OrganizationsPage({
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
    permission: "organizations.read",
    scope: { type: "organization", organizationId },
  })) notFound();

  const currentOrganization = {
    id: String(context.currentOrganization.id),
    name: String(context.currentOrganization.name ?? ""),
    default_locale: (String(context.currentOrganization.default_locale ?? locale) as Locale),
  };
  const canManage = hasPermission(context, {
    organizationId,
    permission: "organizations.manage",
    scope: { type: "organization", organizationId },
  });

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.navigation.home}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.organizations}</h1>
      </header>
      <section className="grid gap-4 md:grid-cols-2" aria-label={copy.shell.selectOrganization}>
        {context.organizations.map((organization) => (
          <article key={String(organization.id)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {String(organization.id) === currentOrganization.id ? copy.shell.selectOrganization : ""}
            </p>
            <h2 className="mt-2 text-lg font-semibold">{String(organization.name ?? organization.slug)}</h2>
            <p className="mt-1 text-sm text-slate-500">{String(organization.slug ?? organization.id)}</p>
          </article>
        ))}
      </section>
      {canManage ? (
        <OrganizationSettingsForm locale={locale} organization={currentOrganization} />
      ) : null}
    </div>
  );
}
