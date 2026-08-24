import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationPath = join(
  root,
  "supabase/migrations/20260824000000_phase_0_foundation.sql",
);

const read = (relativePath) => readFile(join(root, relativePath), "utf8");

test("Phase 0 declares the tenant security boundary", async () => {
  const sql = await read("supabase/migrations/20260824000000_phase_0_foundation.sql");

  for (const table of ["organizations", "organization_memberships", "profiles"]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
    assert.match(sql, new RegExp(`alter table public\\.${table} force row level security`));
  }

  assert.match(sql, /organization_id uuid not null references public\.organizations\(id\)/);
  assert.match(sql, /create index organization_memberships_user_id_idx/);
  assert.match(sql, /create index organization_memberships_organization_id_idx/);
  assert.match(sql, /set search_path = ''/);
  assert.match(sql, /revoke all on table public\.organizations from anon, authenticated/);
  assert.match(sql, /revoke all on table public\.organization_memberships from anon, authenticated/);
});

test("Phase 0 does not grant anonymous access or browser service credentials", async () => {
  const sql = await read("supabase/migrations/20260824000000_phase_0_foundation.sql");
  const envExample = await read(".env.example");

  assert.doesNotMatch(sql, /grant [^;]+ to anon/i);
  assert.doesNotMatch(envExample, /(?:SERVICE_ROLE|SECRET|SUPABASE_SERVICE_ROLE_KEY)\s*=\s*\S+/i);
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_URL=\s*$/m);
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=\s*$/m);
});

test("server authorization contract requires tenant and permission checks", async () => {
  const source = await read("src/lib/authz/authorization.ts");

  assert.match(source, /context\.organizationId === requirement\.organizationId/);
  assert.match(source, /context\.assignments\.some/);
  assert.match(source, /assignment\.permissions\.includes\(requirement\.permission\)/);
  assert.match(source, /scopeContains\(assignment\.scope, requirement\.scope\)/);
  assert.match(source, /RLS remains the final data boundary/);
});

test("migration and pgTAP test use the same Phase 0 fixture boundary", async () => {
  const [migration, tests] = await Promise.all([
    read("supabase/migrations/20260824000000_phase_0_foundation.sql"),
    read("supabase/tests/phase_0_rls.sql"),
  ]);

  assert.ok(migration.includes("create table public.organizations"));
  assert.ok(tests.includes("begin;"));
  assert.ok(tests.includes("rollback;"));
  assert.match(tests, /set local role anon/);
  assert.match(tests, /set local role authenticated/);
  assert.match(tests, /request\.jwt\.claim\.sub/);
});

assert.ok(migrationPath.endsWith("20260824000000_phase_0_foundation.sql"));
