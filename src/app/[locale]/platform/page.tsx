import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";

export default async function PlatformHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const copy = messages[locale];
  const context = await getTenantContext();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.phaseLabel}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.home}</h1>
        <p className="mt-2 text-slate-600">{String(context.currentOrganization.name)}</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={copy.phaseLabel}>
        {[
          [copy.navigation.organizations, context.currentOrganization.name],
          [copy.navigation.branches, context.accessibleBranches.length],
          [copy.navigation.departments, context.accessibleDepartments.length],
          [copy.common.role, context.effectivePermissions.length],
        ].map(([label, value]) => (
          <article key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{String(label)}</p>
            <p className="mt-2 text-2xl font-bold">{String(value)}</p>
          </article>
        ))}
      </section>
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">
        <h2 className="text-lg font-semibold">{copy.shell.emptyState}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {locale === "ar"
            ? "هذا هو Platform Shell فقط. ستضاف وحدات الأعمال في مراحل منفصلة بعد مراجعة أمنية."
            : locale === "fr"
              ? "Ceci est uniquement le Platform Shell. Les modules métier seront ajoutés lors de phases séparées après revue de sécurité."
              : "This is the Platform Shell only. Business modules will be added in separate phases after security review."}
        </p>
      </section>
    </div>
  );
}
