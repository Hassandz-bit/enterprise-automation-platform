import type { OrganizationContext } from "../tenancy/types";

export type Permission = `${string}.${string}`;

export type AuthorizationRequirement = {
  organizationId: string;
  permission: Permission;
};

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
    context.permissions.includes(requirement.permission)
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
