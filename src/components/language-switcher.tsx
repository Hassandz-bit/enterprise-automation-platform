"use client";

import { usePathname, useRouter } from "next/navigation";
import { locales, type Locale } from "@/lib/i18n/config";

const labels: Record<Locale, string> = {
  ar: "العربية",
  fr: "Français",
  en: "English",
};

export function LanguageSwitcher({
  locale,
  direction,
}: Readonly<{
  locale: Locale;
  direction: "rtl" | "ltr";
}>) {
  const router = useRouter();
  const pathname = usePathname();

  function changeLocale(nextLocale: string) {
    if (!locales.includes(nextLocale as Locale)) return;
    const segments = pathname.split("/");
    segments[1] = nextLocale;
    router.push(segments.join("/") || `/${nextLocale}`);
  }

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="sr-only">Language</span>
      <select
        aria-label="Language"
        className="rounded-md border border-slate-200 bg-white px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        dir={direction}
        value={locale}
        onChange={(event) => changeLocale(event.target.value)}
      >
        {locales.map((option) => (
          <option key={option} value={option}>
            {labels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
