-- Phase 1A runtime security tests.
-- Fixtures are transaction-scoped and rolled back; they are not application seed data.

begin;
select plan(34);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'phase1a-owner@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'phase1a-other@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'phase1a-member@example.test');

insert into public.organizations (id, slug, name)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'org-a', 'Phase 1A Org A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'org-b', 'Phase 1A Org B');

insert into public.organization_memberships (id, organization_id, user_id, status)
values
  ('aaaa1111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active'),
  ('bbbb2222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'active');

insert into public.roles (id, organization_id, key, name, is_system)
values
  ('aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'organization_owner', 'Organization Owner', true),
  ('bbbb0001-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'organization_owner', 'Organization Owner', true),
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'member', 'Member', true),
  ('bbbb0002-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'member', 'Member', true);

insert into public.role_permissions (role_id, permission_key)
select 'aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', key from public.permissions;
insert into public.role_permissions (role_id, permission_key)
select 'bbbb0001-bbbb-bbbb-bbbb-bbbbbbbbbbbb', key from public.permissions;
insert into public.role_permissions (role_id, permission_key)
select 'aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', key from public.permissions
where key in ('organizations.read', 'memberships.read', 'branches.read', 'departments.read', 'roles.read', 'settings.read');
insert into public.role_permissions (role_id, permission_key)
select 'bbbb0002-bbbb-bbbb-bbbb-bbbbbbbbbbbb', key from public.permissions
where key in ('organizations.read', 'memberships.read', 'branches.read', 'departments.read', 'roles.read', 'settings.read');

insert into public.role_assignments (organization_id, membership_id, role_id, scope_type)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaa1111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'organization'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbb2222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbb0001-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'organization');

-- Cross-tenant fixtures are created before switching to authenticated, never by bypassing RLS.
insert into public.branches (id, organization_id, slug, name)
values ('bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'branch-b1', 'Branch B1');
insert into public.departments (id, organization_id, branch_id, slug, name)
values ('bbbb2222-cccc-dddd-eeee-ffffffffffff', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'dept-b1', 'Department B1');

set local role anon;
select throws_ok($$select * from public.organizations$$, '42501', null, 'anon cannot read organizations');
select throws_ok($$select * from public.branches$$, '42501', null, 'anon cannot read branches');
select throws_ok($$select * from private.audit_logs$$, '42501', null, 'anon cannot read audit logs');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select slug from public.organizations where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  array['org-a']::text[],
  'owner reads their organization'
);
select is_empty(
  $$select * from public.organizations where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  'owner cannot read another organization'
);
select is_empty(
  $$update public.organizations set name = 'tampered' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' returning id$$,
  'owner cannot update another organization'
);
select throws_ok(
  $$delete from public.organizations where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501',
  null,
  'organization delete is not granted to the client'
);

select results_eq(
  $$select (public.create_organization('org-c', 'Phase 1A Org C', 'en')).slug$$,
  array['org-c']::text[],
  'authenticated user can onboard an organization through the server RPC'
);
select throws_ok(
  $$select * from private.audit_logs$$,
  '42501',
  null,
  'authenticated users cannot read the private audit log table'
);

select results_eq(
  $$insert into public.branches (id, organization_id, slug, name)
    values ('aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'branch-a1', 'Branch A1')
    returning slug$$,
  array['branch-a1']::text[],
  'owner can create a branch in their organization'
);
select results_eq(
  $$select slug from public.branches where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  array['branch-a1']::text[],
  'owner can read their branch'
);
select is_empty(
  $$select * from public.branches where id = 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee'$$,
  'owner cannot read another organization branch'
);
select throws_ok(
  $$insert into public.branches (organization_id, slug, name)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'branch-b2', 'Branch B2')$$,
  '42501',
  null,
  'owner cannot create a branch in another organization'
);
select results_eq(
  $$update public.branches set name = 'Branch A1 Updated'
    where id = 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee'
    returning name$$,
  array['Branch A1 Updated']::text[],
  'owner can update their branch'
);
select is_empty(
  $$update public.branches set name = 'tampered'
    where id = 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee'
    returning id$$,
  'owner cannot update another organization branch'
);
select is_empty(
  $$delete from public.branches where id = 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee' returning id$$,
  'owner cannot delete another organization branch'
);

select results_eq(
  $$insert into public.departments (id, organization_id, branch_id, slug, name)
    values ('aaaa2222-bbbb-cccc-dddd-eeeeeeeeeeee', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'dept-a1', 'Department A1')
    returning slug$$,
  array['dept-a1']::text[],
  'owner can create a department on their branch'
);
select is_empty(
  $$select * from public.departments where id = 'bbbb2222-cccc-dddd-eeee-ffffffffffff'$$,
  'owner cannot read another organization department'
);
select throws_ok(
  $$insert into public.departments (organization_id, branch_id, slug, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'invalid-cross-branch', 'Invalid')$$,
  '23503',
  null,
  'database FK prevents a department from referencing another organization branch'
);
select throws_ok(
  $$update public.departments set branch_id = 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee'
    where id = 'aaaa2222-bbbb-cccc-dddd-eeeeeeeeeeee'$$,
  '23503',
  null,
  'database FK prevents moving a department across organizations'
);
select is_empty(
  $$delete from public.departments where id = 'bbbb2222-cccc-dddd-eeee-ffffffffffff' returning id$$,
  'owner cannot delete another organization department'
);

select is_empty(
  $$select * from public.organization_memberships where organization_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  'owner cannot read memberships from another organization'
);
select throws_ok(
  $$insert into public.organization_memberships (organization_id, user_id, status)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'pending')$$,
  '42501',
  null,
  'owner cannot insert a membership into another organization'
);
select results_eq(
  $$select status from public.invite_membership('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'phase1a-member@example.test', 'member')$$,
  array['pending']::text[],
  'owner can invite an authenticated user through the server RPC'
);
select results_eq(
  $$select status from public.update_membership_status(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    (select id from public.organization_memberships where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and user_id = '33333333-3333-3333-3333-333333333333'),
    'active')$$,
  array['active']::text[],
  'owner can activate a membership through the server RPC'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$insert into public.role_assignments (organization_id, membership_id, role_id, scope_type)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      (select id from public.organization_memberships where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and user_id = '33333333-3333-3333-3333-333333333333'),
      'aaaa0001-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'organization')$$,
  '42501',
  null,
  'member cannot assign the organization owner role'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$insert into public.roles (organization_id, key, name, is_system)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'branch_manager', 'Branch Manager', false)
    returning key$$,
  array['branch_manager']::text[],
  'owner can create a custom platform role'
);
select results_eq(
  $$insert into public.role_permissions (role_id, permission_key)
    values ((select id from public.roles where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and key = 'branch_manager'), 'branches.manage')
    returning permission_key$$,
  array['branches.manage']::text[],
  'owner can attach a permission to a custom role'
);
select results_eq(
  $$insert into public.role_assignments (organization_id, membership_id, role_id, scope_type, branch_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      (select id from public.organization_memberships where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and user_id = '33333333-3333-3333-3333-333333333333'),
      (select id from public.roles where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and key = 'branch_manager'),
      'branch', 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee')
    returning scope_type$$,
  array['branch']::text[],
  'owner can assign a custom role to a branch scope'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select ok(
  private.has_permission('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'branches.manage', 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee', null),
  'branch-scoped assignment grants management on the assigned branch'
);
select ok(
  not private.has_permission('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'branches.manage', 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee', null),
  'branch-scoped assignment denies management outside the assigned branch'
);
select is_empty(
  $$update public.branches set name = 'cross-tenant' where id = 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee' returning id$$,
  'scoped member cannot update a branch in another organization'
);
select results_eq(
  $$update public.branches set name = 'Branch A1 Scoped Update'
    where id = 'aaaa1111-bbbb-cccc-dddd-eeeeeeeeeeee'
    returning name$$,
  array['Branch A1 Scoped Update']::text[],
  'scoped member can update the authorized branch'
);
select throws_ok(
  $$insert into public.departments (organization_id, branch_id, slug, name)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbb1111-bbbb-cccc-dddd-eeeeeeeeeeee', 'member-invalid', 'Invalid')$$,
  '42501',
  null,
  'scoped member cannot mutate a department outside the assigned scope'
);

select * from finish();
rollback;
