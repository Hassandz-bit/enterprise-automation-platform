"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTenantContext } from "./context";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export async function switchOrganizationAction(
  organizationId: string,
  locale = "ar",
) {
  const context = await getTenantContext(organizationId);
  const cookieStore = await cookies();
  cookieStore.set("active_organization_id", context.currentOrganization.id as string, cookieOptions);
  cookieStore.delete("active_branch_id");
  redirect(`/${locale}/platform`);
}

export async function switchBranchAction(
  organizationId: string,
  branchId: string,
  locale = "ar",
) {
  const context = await getTenantContext(organizationId);
  const branch = context.accessibleBranches.find((item) => item.id === branchId);
  if (!branch) throw new Error("FORBIDDEN");

  const cookieStore = await cookies();
  cookieStore.set("active_branch_id", branchId, cookieOptions);
  redirect(`/${locale}/platform`);
}
