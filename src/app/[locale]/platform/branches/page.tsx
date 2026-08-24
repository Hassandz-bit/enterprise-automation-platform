import { notFound } from "next/navigation";
import { deleteBranchAction } from "@/lib/auth/actions";
import { hasPermission } from "@/lib/authz/authorization";
import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { BranchForm } from "./branch-form";

export default async function BranchesPage({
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
  const canRead = context.effectivePermissions.includes("branches.read");
  const canManageOrganization = hasPermission(context, {
    organizationId,
    permission: "branches.manage",
    scope: { type: "organization", organizationId },
  });
  if (!canRead) notFound();

  const branches = context.accessibleBranches as Array<{ id: string; name: string; slug: string }>;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.navigation.organizations}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.branches}</h1>
      </header>
      {canManageOrganization ? <BranchForm locale={locale} organizationId={organizationId} /> : null}
      {branches.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-600">{copy.shell.emptyState}</p>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2" aria-label={copy.navigation.branches}>
          {branches.map((branch) => (
            <article key={branch.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{branch.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{branch.slug}</p>
                </div>
                {hasPermission(context, {
                  organizationId,
                  permission: "branches.manage",
                  scope: { type: "branch", organizationId, branchId: branch.id },
                }) ? (
                  <form action={deleteBranchAction.bind(null, organizationId, branch.id)}>
                    <button
                      className="rounded-md px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      type="submit"
                    >
                      {copy.common.delete}
                    </button>
                  </form>
                ) : null}
              </div>
              {hasPermission(context, {
                organizationId,
                permission: "branches.manage",
                scope: { type: "branch", organizationId, branchId: branch.id },
              }) ? (
                <div className="mt-4">
                  <BranchForm locale={locale} organizationId={organizationId} branch={branch} />
                </div>
              ) : null}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
