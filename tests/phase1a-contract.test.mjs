import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const migration = await readFile(
  join(root, "supabase/migrations/20260824010000_phase_1a_foundation_runtime.sql"),
  "utf8",
);
const pgTap = await readFile(
  join(root, "supabase/tests/phase_1a_foundation.sql"),
  "utf8",
);
const workflow = await readFile(
  join(root, ".github/workflows/database-tests.yml"),
  "utf8",
);
const tenantContext = await readFile(join(root, "src/lib/tenant/context.ts"), "utf8");
const tenantSwitch = await readFile(join(root, "src/lib/tenant/switch.ts"), "utf8");
const proxy = await readFile(join(root, "src/proxy.ts"), "utf8");

test("Phase 1A migration contains only foundation runtime entities", () => {
  for (const table of [
    "branches",
    "departments",
    "permissions",
    "roles",
    "role_permissions",
    "role_assignments",
  ]) {
    assert.match(migration, new RegExp(`create table public\\.${table}`));
  }

  assert.doesNotMatch(
    migration,
    /create table public\.(requests|documents|workflows|invoices|employees|sales|inventory)/i,
  );
});

test("Phase 1A migration enforces tenant-safe branch and department relations", () => {
  assert.match(migration, /organization_id uuid not null references public\.organizations\(id\)/);
  assert.match(migration, /foreign key \(organization_id, branch_id\)[\s\S]*?references public\.branches\(organization_id, id\)/);
  assert.match(migration, /foreign key \(organization_id, department_id\)[\s\S]*?references public\.departments\(organization_id, id\)/);
  assert.match(migration, /unique nulls not distinct/);
});

test("Phase 1A protects audit records and sensitive RPCs from direct client writes", () => {
  assert.match(migration, /create table private\.audit_logs/);
  assert.match(migration, /revoke all on table private\.audit_logs from public, anon, authenticated/);
  assert.match(migration, /create or replace function private\.audit_row_change/);
  assert.match(migration, /create or replace function public\.create_organization/);
  assert.match(migration, /create or replace function public\.invite_membership/);
  assert.match(migration, /create or replace function public\.update_membership_status/);
  assert.match(migration, /revoke all on function public\.create_organization/);
});

test("Phase 1A pgTAP plan equals its executable assertion count", () => {
  const plan = Number(pgTap.match(/select plan[(]([0-9]+)[)];/)?.[1]);
  const assertions = pgTap.match(/^select (?:throws_ok|results_eq|is_empty|ok)[(]/gm) ?? [];
  assert.equal(plan, assertions.length);
  assert.equal(plan, 34);
});

test("Tenant context and switching are server-derived and revalidated", () => {
  assert.match(tenantContext, /supabase\.auth\.getClaims\(\)/);
  assert.match(tenantContext, /status", "active"/);
  assert.match(tenantContext, /memberships\.find/);
  assert.match(tenantContext, /active_organization_id/);
  assert.match(tenantSwitch, /getTenantContext\(organizationId\)/);
  assert.doesNotMatch(tenantSwitch, /localStorage/);
  assert.match(proxy, /protectedPathPattern/);
  assert.match(proxy, /supabase\.auth\.getClaims\(\)/);
});

test("CI runs static security and real local Supabase database tests", () => {
  assert.match(workflow, /npm run security:check-schema/);
  assert.match(workflow, /supabase db start/);
  assert.match(workflow, /supabase test db/);
  assert.match(workflow, /pull_request:/);
});
