/**
 * Explicit tenant scope used by future role assignments.
 *
 * Scope identity is always tenant-bound. These are contracts only; the source
 * of truth must be server-side membership/role data protected by PostgreSQL RLS.
 */
export type OrganizationScope = {
  type: "organization";
  organizationId: string;
};

export type BranchScope = {
  type: "branch";
  organizationId: string;
  branchId: string;
};

export type DepartmentScope = {
  type: "department";
  organizationId: string;
  branchId: string;
  departmentId: string;
};

export type AccessScope = OrganizationScope | BranchScope | DepartmentScope;

export type RoleAssignment = {
  role: string;
  permissions: readonly string[];
  scope: AccessScope;
};

/**
 * The minimum tenant context required by server-side application services.
 *
 * This is a contract, not a source of truth. Implementations must derive the
 * organization from the authenticated user and a verified membership lookup;
 * they must never trust an organization id supplied only by the browser.
 */
export type OrganizationContext = {
  organizationId: string;
  userId: string;
  membershipId: string;
  assignments: readonly RoleAssignment[];
};

export type TenantScopedRecord = {
  organization_id: string;
};
