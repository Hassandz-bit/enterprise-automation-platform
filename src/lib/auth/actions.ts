"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../supabase/server";

export type ActionState = {
  error?: string;
};

function safeRedirectPath(value: FormDataEntryValue | null, fallback: string) {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  return value;
}

export async function signInAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeRedirectPath(formData.get("next"), "/ar/platform");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    return { error: "Unable to verify the sign-in details." };
  }

  await supabase.from("profiles").upsert(
    { id: data.user.id },
    { onConflict: "id", ignoreDuplicates: true },
  );

  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/ar/login");
}

export async function createOrganizationAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const locale = String(formData.get("locale") ?? "ar");

  if (!slug || !name || !["ar", "fr", "en"].includes(locale)) {
    return { error: "Provide a valid organization name, slug, and locale." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_organization", {
    input_slug: slug,
    input_name: name,
    input_locale: locale,
  });

  if (error || !data) {
    return { error: error?.message ?? "Unable to create the organization." };
  }

  const cookieStore = await cookies();
  cookieStore.set("active_organization_id", String(data.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  revalidatePath("/", "layout");
  redirect(`/${locale}/platform/organizations`);
}

export async function updateOrganizationAction(
  organizationId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const locale = String(formData.get("default_locale") ?? "ar");
  if (!name || !["ar", "fr", "en"].includes(locale)) {
    return { error: "Provide a valid organization name and locale." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("organizations")
    .update({ name, default_locale: locale })
    .eq("id", organizationId);

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/organizations");
  return {};
}

export async function inviteMembershipAction(
  organizationId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const roleKey = String(formData.get("role_key") ?? "member").trim().toLowerCase();

  if (!email || !roleKey) return { error: "Email and role are required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("invite_membership", {
    input_organization_id: organizationId,
    input_email: email,
    input_role_key: roleKey,
  });

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/members");
  return {};
}

export async function updateMembershipAction(
  organizationId: string,
  membershipId: string,
  status: "pending" | "active" | "suspended" | "revoked",
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_membership_status", {
    input_organization_id: organizationId,
    input_membership_id: membershipId,
    input_status: status,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/ar/platform/members");
}

export async function createBranchAction(
  organizationId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  if (!name || !slug) return { error: "Branch name and slug are required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("branches")
    .insert({ organization_id: organizationId, name, slug });

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/branches");
  return {};
}

export async function updateBranchAction(
  organizationId: string,
  branchId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  if (!name || !slug) return { error: "Branch name and slug are required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("branches")
    .update({ name, slug })
    .eq("id", branchId)
    .eq("organization_id", organizationId);

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/branches");
  return {};
}

export async function deleteBranchAction(
  organizationId: string,
  branchId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("branches")
    .delete()
    .eq("id", branchId)
    .eq("organization_id", organizationId);

  if (error) throw new Error(error.message);
  revalidatePath("/ar/platform/branches");
}

export async function createDepartmentAction(
  organizationId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const branchId = String(formData.get("branch_id") ?? "");
  if (!name || !slug || !branchId) {
    return { error: "Department name, slug, and branch are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("departments").insert({
    organization_id: organizationId,
    branch_id: branchId,
    name,
    slug,
  });

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/departments");
  return {};
}

export async function updateDepartmentAction(
  organizationId: string,
  departmentId: string,
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const branchId = String(formData.get("branch_id") ?? "");
  if (!name || !slug || !branchId) {
    return { error: "Department name, slug, and branch are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("departments")
    .update({ name, slug, branch_id: branchId })
    .eq("id", departmentId)
    .eq("organization_id", organizationId);

  if (error) return { error: error.message };
  revalidatePath("/ar/platform/departments");
  return {};
}

export async function deleteDepartmentAction(
  organizationId: string,
  departmentId: string,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("departments")
    .delete()
    .eq("id", departmentId)
    .eq("organization_id", organizationId);

  if (error) throw new Error(error.message);
  revalidatePath("/ar/platform/departments");
}
