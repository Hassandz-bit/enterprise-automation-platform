import "server-only";

import { cookies } from "next/headers";
import { createSupabaseServerClient } from "../supabase/server";
import type { OrganizationContext, RoleAssignment } from "../tenancy/types";

export type TenantMembership = {
  id: string;
  organization_id: string;
  user_id: string;
  status: "pending" | "active" | "suspended" | "revoked";
};

export type TenantContext = OrganizationContext & {
  user: {
    id: string;
    email?: string;
  };
  profile: Record<string, unknown> | null;
  currentOrganization: Record<string, unknown>;
  currentMembership: TenantMembership;
  organizations: Record<string, unknown>[];
  accessibleBranches: Record<string, unknown>[];
  accessibleDepartments: Record<string, unknown>[];
  effectivePermissions: string[];
};

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("AUTHENTICATION_REQUIRED");
  }
}

export class TenantNotFoundError extends Error {
  constructor() {
    super("TENANT_NOT_FOUND");
  }
}

export async function getTenantContext(
  requestedOrganizationId?: string,
): Promise<TenantContext> {
  const supabase = await createSupabaseServerClient();
  const claimsResult = await supabase.auth.getClaims();
  const claims = claimsResult.data?.claims;

  if (!claims?.sub) throw new AuthenticationRequiredError();

  const userId = claims.sub;
  const activeOrganizationCookie = (await cookies()).get(
    "active_organization_id",
  )?.value;
  const [userResult, profileResult, membershipsResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("organization_memberships")
      .select("id, organization_id, user_id, status")
      .eq("user_id", userId)
      .eq("status", "active"),
  ]);

  if (userResult.error || !userResult.data.user) {
    throw new AuthenticationRequiredError();
  }
  if (profileResult.error) throw new Error(profileResult.error.message);
  if (membershipsResult.error) throw new Error(membershipsResult.error.message);

  const memberships = (membershipsResult.data ?? []) as TenantMembership[];
  const requestedId = requestedOrganizationId ?? activeOrganizationCookie;
  const selectedMembership = requestedId
    ? memberships.find((membership) => membership.organization_id === requestedId)
    : memberships[0];

  if (!selectedMembership) throw new TenantNotFoundError();

  const organizationsResult = await supabase
    .from("organizations")
    .select("id, slug, name, default_locale, enabled_modules")
    .in(
      "id",
      memberships.map((membership) => membership.organization_id),
    )
    .order("name");
  if (organizationsResult.error) throw new Error(organizationsResult.error.message);

  const currentOrganization = organizationsResult.data.find(
    (organization) => organization.id === selectedMembership.organization_id,
  );
  if (!currentOrganization) throw new TenantNotFoundError();

  const [branchesResult, departmentsResult, assignmentsResult] = await Promise.all([
    supabase
      .from("branches")
      .select("id, organization_id, slug, name")
      .eq("organization_id", selectedMembership.organization_id)
      .order("name"),
    supabase
      .from("departments")
      .select("id, organization_id, branch_id, slug, name")
      .eq("organization_id", selectedMembership.organization_id)
      .order("name"),
    supabase
      .from("role_assignments")
      .select("id, role_id, scope_type, branch_id, department_id")
      .eq("organization_id", selectedMembership.organization_id)
      .eq("membership_id", selectedMembership.id),
  ]);

  if (branchesResult.error) throw new Error(branchesResult.error.message);
  if (departmentsResult.error) throw new Error(departmentsResult.error.message);
  if (assignmentsResult.error) throw new Error(assignmentsResult.error.message);

  const roleIds = [...new Set((assignmentsResult.data ?? []).map((assignment) => assignment.role_id))];
  const rolePermissionsResult = roleIds.length
    ? await supabase
        .from("role_permissions")
        .select("role_id, permission_key")
        .in("role_id", roleIds)
    : { data: [], error: null };

  if (rolePermissionsResult.error) {
    throw new Error(rolePermissionsResult.error.message);
  }

  const permissionByRole = new Map<string, string[]>();
  for (const permission of rolePermissionsResult.data ?? []) {
    const current = permissionByRole.get(permission.role_id) ?? [];
    current.push(permission.permission_key);
    permissionByRole.set(permission.role_id, current);
  }

  const assignments: RoleAssignment[] = (assignmentsResult.data ?? []).map((assignment) => ({
    role: assignment.role_id,
    permissions: permissionByRole.get(assignment.role_id) ?? [],
    scope:
      assignment.scope_type === "organization"
        ? { type: "organization", organizationId: selectedMembership.organization_id }
        : assignment.scope_type === "branch"
          ? {
              type: "branch",
              organizationId: selectedMembership.organization_id,
              branchId: String(assignment.branch_id),
            }
          : {
              type: "department",
              organizationId: selectedMembership.organization_id,
              branchId: String(assignment.branch_id ?? ""),
              departmentId: String(assignment.department_id),
            },
  }));

  const effectivePermissions = [
    ...new Set(assignments.flatMap((assignment) => assignment.permissions)),
  ].sort();

  return {
    organizationId: selectedMembership.organization_id,
    userId,
    membershipId: selectedMembership.id,
    assignments,
    user: {
      id: userResult.data.user.id,
      email: userResult.data.user.email ?? undefined,
    },
    profile: (profileResult.data as Record<string, unknown> | null) ?? null,
    currentOrganization: currentOrganization as Record<string, unknown>,
    currentMembership: selectedMembership,
    organizations: organizationsResult.data as Record<string, unknown>[],
    accessibleBranches: (branchesResult.data ?? []) as Record<string, unknown>[],
    accessibleDepartments: (departmentsResult.data ?? []) as Record<string, unknown>[],
    effectivePermissions,
  };
}
