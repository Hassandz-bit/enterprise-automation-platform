import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/lib/auth/actions";
import { switchBranchAction, switchOrganizationAction } from "@/lib/tenant/switch";
import { directionByLocale, isLocale, messages, type Locale } from "@/lib/i18n/config";
import type { TenantContext } from "@/lib/tenant/context";
import { LanguageSwitcher } from "./language-switcher";

export function PlatformShell({
  children,
  context,
  locale: rawLocale,
}: Readonly<{
  children: ReactNode;
  context: TenantContext;
  locale: string;
}>) {
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const copy = messages[locale];
  const hasPermission = (permission: string) =>
    context.effectivePermissions.includes(permission);
  const organizationId = String(context.currentOrganization.id);

  const navigation = [
    { href: `/${locale}/platform`, label: copy.navigation.home },
    {
      href: `/${locale}/platform/organizations`,
      label: copy.navigation.organizations,
      permission: "organizations.read",
    },
    {
      href: `/${locale}/platform/branches`,
      label: copy.navigation.branches,
      permission: "branches.read",
    },
    {
      href: `/${locale}/platform/departments`,
      label: copy.navigation.departments,
      permission: "departments.read",
    },
    {
      href: `/${locale}/platform/members`,
      label: copy.navigation.members,
      permission: "memberships.read",
    },
    {
      href: `/${locale}/platform/settings`,
      label: copy.navigation.settings,
      permission: "settings.read",
    },
  ].filter((item) => !item.permission || hasPermission(item.permission));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:m-3 focus:rounded-md focus:bg-slate-950 focus:px-4 focus:py-2 focus:text-white"
        href="#main-content"
      >
        {copy.shell.skipToContent}
      </a>
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
        <aside className="border-b border-slate-200 bg-white p-4 lg:w-72 lg:border-b-0 lg:border-e">
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">
              {copy.phaseLabel}
            </p>
            <p className="mt-2 text-xl font-bold">{copy.appName}</p>
          </div>
          <nav aria-label={copy.navigation.home}>
            <ul className="flex gap-2 overflow-x-auto lg:flex-col">
              {navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    className="block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">{copy.shell.selectOrganization}</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {context.organizations.map((organization) => (
                    <form
                      key={String(organization.id)}
                      action={switchOrganizationAction.bind(null, String(organization.id), locale)}
                    >
                      <button
                        className={`rounded-full border px-3 py-1.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                          String(organization.id) === organizationId
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 text-slate-600 hover:border-slate-400"
                        }`}
                        type="submit"
                      >
                        {String(organization.name ?? organization.slug ?? organization.id)}
                      </button>
                    </form>
                  ))}
                </div>
                {context.accessibleBranches.length > 0 ? (
                  <div className="mt-3">
                    <p className="text-xs text-slate-500">{copy.common.branch}</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {context.accessibleBranches.map((branch) => (
                        <form
                          key={String(branch.id)}
                          action={switchBranchAction.bind(null, organizationId, String(branch.id), locale)}
                        >
                          <button
                            className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            type="submit"
                          >
                            {String(branch.name ?? branch.slug ?? branch.id)}
                          </button>
                        </form>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <LanguageSwitcher locale={locale} direction={directionByLocale[locale]} />
                <div className="text-end text-sm">
                  <p className="font-medium">{context.user.email ?? context.user.id}</p>
                  <form action={signOutAction}>
                    <button
                      className="text-slate-500 underline-offset-4 hover:text-slate-950 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      type="submit"
                    >
                      {copy.auth.logout}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </header>
          <main id="main-content" className="flex-1 p-4 sm:p-6">
            {children}
          </main>
        </section>
      </div>
    </div>
  );
}
