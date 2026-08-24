import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getTenantContext, TenantNotFoundError } from "@/lib/tenant/context";
import { PlatformShell } from "@/components/platform-shell";

export default async function PlatformLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  let context;

  try {
    context = await getTenantContext();
  } catch (error) {
    if (error instanceof TenantNotFoundError) {
      redirect(`/${locale}/onboarding/organization`);
    }
    redirect(`/${locale}/login`);
  }

  return (
    <PlatformShell locale={locale} context={context}>
      {children}
    </PlatformShell>
  );
}
