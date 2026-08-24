import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/user";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";
import { OrganizationForm } from "./organization-form";

export default async function OrganizationOnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) redirect("/ar/onboarding/organization");

  const user = await getAuthenticatedUser();
  if (!user) redirect(`/${rawLocale}/login?next=/${rawLocale}/onboarding/organization`);

  const locale = rawLocale as Locale;
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-indigo-600">{messages[locale].phaseLabel}</p>
        <h1 className="mt-3 text-3xl font-bold">
          {locale === "ar" ? "تهيئة المؤسسة" : locale === "fr" ? "Configurer l’organisation" : "Set up your organization"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {locale === "ar"
            ? "سيُشتق المستخدم المالك من جلسة Auth على الخادم."
            : locale === "fr"
              ? "Le propriétaire sera dérivé de la session Auth côté serveur."
              : "The owner will be derived from the server-side Auth session."}
        </p>
        <div className="mt-8">
          <OrganizationForm locale={locale} />
        </div>
      </section>
    </main>
  );
}
