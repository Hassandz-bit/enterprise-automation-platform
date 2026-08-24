import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const root = "/home/ubuntu/enterprise-automation-platform";
const migration = await readFile(
  join(root, "supabase/migrations/20260824000000_phase_0_foundation.sql"),
  "utf8",
);
const pgTap = await readFile(
  join(root, "supabase/tests/phase_0_rls.sql"),
  "utf8",
);

test("pgTAP plan matches the number of executable assertions", () => {
  const plan = Number(pgTap.match(/select plan[(]([0-9]+)[)];/)?.[1]);
  const assertions = pgTap.match(/select (?:throws_ok|results_eq|is_empty)[(]/g) ?? [];

  assert.equal(plan, assertions.length);
});

test("each exposed Phase 0 table has explicit authenticated grants", () => {
  assert.match(migration, /grant select on table public\.organizations to authenticated/);
  assert.match(migration, /grant select on table public\.organization_memberships to authenticated/);
  assert.match(migration, /grant select, insert, update on table public\.profiles to authenticated/);
});

test("policies name the authenticated role explicitly", () => {
  const policyBlocks = migration.match(/create policy[\s\S]*?(?=\ncreate policy|\ncommit;)/g) ?? [];
  assert.equal(policyBlocks.length, 5);
  for (const block of policyBlocks) {
    assert.match(block, /\n  to authenticated\n/);
  }
});

test("write policies constrain both existing and resulting rows", () => {
  assert.match(migration, /create policy profiles_update_owner[\s\S]*?using \(\(select auth\.uid\(\)\) = id\)[\s\S]*?with check \(\(select auth\.uid\(\)\) = id\)/);
  assert.match(migration, /create policy profiles_insert_owner[\s\S]*?with check \(\(select auth\.uid\(\)\) = id\)/);
});

test("pgTAP covers allow and deny cases for both tenant and profile access", () => {
  assert.match(pgTap, /a member sees only their organization/);
  assert.match(pgTap, /a user from another organization sees no rows from org A/);
  assert.match(pgTap, /a user can create only their own profile/);
  assert.match(pgTap, /a user cannot create another user profile/);
  assert.match(pgTap, /a user cannot update another user profile/);
  assert.match(pgTap, /a user can update their own profile/);
});
