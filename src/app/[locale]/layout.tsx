import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  directionByLocale,
  isLocale,
  messages,
  type Locale,
} from "@/lib/i18n/config";

export async function generateStaticParams() {
  return [{ locale: "ar" }, { locale: "fr" }, { locale: "en" }];
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();

  const locale = rawLocale as Locale;
  return (
    <div lang={locale} dir={directionByLocale[locale]} data-locale={locale}>
      <div data-app-name={messages[locale].appName}>{children}</div>
    </div>
  );
}
