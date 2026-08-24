import { notFound } from "next/navigation";
import { updateMembershipAction } from "@/lib/auth/actions";
import { hasPermission } from "@/lib/authz/authorization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTenantContext } from "@/lib/tenant/context";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { MemberInviteForm } from "./member-invite-form";

export default async function MembersPage({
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
  const canRead = hasPermission(context, {
    organizationId,
    permission: "memberships.read",
    scope: { type: "organization", organizationId },
  });
  const canManage = hasPermission(context, {
    organizationId,
    permission: "memberships.manage",
    scope: { type: "organization", organizationId },
  });
  if (!canRead) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: memberships, error } = await supabase
    .from("organization_memberships")
    .select("id, organization_id, user_id, status, created_at")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold text-indigo-600">{copy.navigation.organizations}</p>
        <h1 className="mt-2 text-3xl font-bold">{copy.navigation.members}</h1>
      </header>
      {canManage ? <MemberInviteForm locale={locale} organizationId={organizationId} /> : null}
      {memberships?.length ? (
        <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-start">
              <tr>
                <th className="px-4 py-3 font-semibold">{copy.common.userId}</th>
                <th className="px-4 py-3 font-semibold">{copy.common.status}</th>
                {canManage ? <th className="px-4 py-3 font-semibold">{copy.common.actions}</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {memberships.map((membership) => (
                <tr key={membership.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{membership.user_id}</td>
                  <td className="px-4 py-3">{membership.status}</td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {(["active", "suspended", "revoked"] as const).map((status) => (
                          <form
                            key={status}
                            action={updateMembershipAction.bind(null, organizationId, membership.id, status)}
                          >
                            <button
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              type="submit"
                            >
                              {status}
                            </button>
                          </form>
                        ))}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-600">{copy.shell.emptyState}</p>
        </section>
      )}
    </div>
  );
}
