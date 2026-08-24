import type {
  AccessScope,
  OrganizationContext,
} from "../tenancy/types";

export type Permission = `${string}.${string}`;

export type AuthorizationRequirement = {
  organizationId: string;
  permission: Permission;
  scope: AccessScope;
};

function scopeContains(assigned: AccessScope, requested: AccessScope): boolean {
  if (assigned.organizationId !== requested.organizationId) {
    return false;
  }

  if (assigned.type === "organization") {
    return true;
  }

  if (assigned.type === "branch") {
    return (
      requested.type === "branch" ||
      requested.type === "department"
    ) && assigned.branchId === requested.branchId;
  }

  return (
    requested.type === "department" &&
    assigned.branchId === requested.branchId &&
    assigned.departmentId === requested.departmentId
  );
}

/**
 * Server-side guard used by application services before a mutation.
 *
 * PostgreSQL RLS remains the final data boundary. This helper improves
 * failure behavior and keeps authorization decisions explicit in the server
 * layer; it must never be copied into client-only code as a security control.
 */
export function hasPermission(
  context: OrganizationContext,
  requirement: AuthorizationRequirement,
): boolean {
  return (
    context.organizationId === requirement.organizationId &&
    context.assignments.some(
      (assignment) =>
        assignment.permissions.includes(requirement.permission) &&
        scopeContains(assignment.scope, requirement.scope),
    )
  );
}

export function assertAuthorized(
  context: OrganizationContext,
  requirement: AuthorizationRequirement,
): void {
  if (!hasPermission(context, requirement)) {
    throw new Error("FORBIDDEN");
  }
}
