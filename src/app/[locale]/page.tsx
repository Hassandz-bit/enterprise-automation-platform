import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) redirect("/ar/login");
  redirect(`/${locale}/platform`);
}
