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
  roles: readonly string[];
  permissions: readonly string[];
};

export type TenantScopedRecord = {
  organization_id: string;
};
