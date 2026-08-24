import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/user";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const { next } = await searchParams;
  if (!isLocale(rawLocale)) redirect("/ar/login");

  const user = await getAuthenticatedUser();
  if (user) redirect(`/${rawLocale}/platform`);

  const locale = rawLocale as Locale;
  const nextPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : `/${locale}/platform`;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-indigo-600">{messages[locale].phaseLabel}</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-950">{messages[locale].auth.login}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">{messages[locale].appName}</p>
        <div className="mt-8">
          <LoginForm locale={locale} nextPath={nextPath} />
        </div>
      </section>
    </main>
  );
}
