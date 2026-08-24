"use client";

import { useParams } from "next/navigation";
import { isLocale, messages, type Locale } from "@/lib/i18n/config";

export default function PlatformError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ locale?: string }>();
  const locale: Locale = params.locale && isLocale(params.locale) ? params.locale : "ar";
  const copy = messages[locale];

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-6" role="alert">
      <h1 className="text-xl font-semibold text-rose-900">{copy.common.platformError}</h1>
      <p className="mt-2 text-sm leading-6 text-rose-800">{copy.common.error}</p>
      <button
        className="mt-5 rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white hover:bg-rose-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
        onClick={() => reset()}
        type="button"
      >
        {copy.common.tryAgain}
      </button>
    </section>
  );
}
