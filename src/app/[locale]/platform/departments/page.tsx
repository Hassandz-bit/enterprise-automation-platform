import { notFound } from "next/navigation";
import { deleteDepartmentAction } from "@/lib/auth/actions";
import { hasPermission } from "@/lib/authz/authorization";
import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { DepartmentForm } from "./department-form";

export default async function DepartmentsPage({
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
  const canRead = context.effectivePermissions.includes("departments.read");
  const canManageOrganization = hasPermission(context, {
    organizationId,
    permission: "departments.manage",
    scope: { type: "organization", organizationId },
  });
  if (!canRead) notFound();
  const branches = context.accessibleBranches as Array<{ id: string; name: string }>;
  const departments = context.accessibleDepartments as Array<{
    id: string;
    name: string;
    slug: string;
    branch_id: string;
  }>;
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.navigation.branches}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.departments}</h1>
      </header>
      {canManageOrganization ? (
        <DepartmentForm locale={locale} organizationId={organizationId} branches={branches} />
      ) : null}
      {departments.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-600">{copy.shell.emptyState}</p>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2" aria-label={copy.navigation.departments}>
          {departments.map((department) => (
            <article key={department.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{department.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{department.slug}</p>
                  <p className="mt-2 text-xs text-slate-500">{branchNames.get(department.branch_id) ?? department.branch_id}</p>
                </div>
                {hasPermission(context, {
                  organizationId,
                  permission: "departments.manage",
                  scope: {
                    type: "department",
                    organizationId,
                    branchId: department.branch_id,
                    departmentId: department.id,
                  },
                }) ? (
                  <form action={deleteDepartmentAction.bind(null, organizationId, department.id)}>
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
                permission: "departments.manage",
                scope: {
                  type: "department",
                  organizationId,
                  branchId: department.branch_id,
                  departmentId: department.id,
                },
              }) ? (
                <div className="mt-4">
                  <DepartmentForm
                    locale={locale}
                    organizationId={organizationId}
                    branches={branches}
                    department={department}
                  />
                </div>
              ) : null}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
