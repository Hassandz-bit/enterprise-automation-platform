-- Phase 0 RLS tests.
-- Fixtures are transaction-scoped and rolled back; they are not application seed data.

begin;
select plan(16);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'phase0-owner@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'phase0-other@example.test');

insert into public.organizations (id, slug, name)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'org-a', 'Phase 0 Org A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'org-b', 'Phase 0 Org B');

insert into public.organization_memberships (organization_id, user_id, status)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'active');

-- Phase 1A replaces membership-only reads with explicit platform roles.
insert into public.roles (id, organization_id, key, name, is_system)
values
  ('aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'member', 'Member', true),
  ('bbbb0002-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'member', 'Member', true);

insert into public.role_permissions (role_id, permission_key)
select 'aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', key
from public.permissions
where key in ('organizations.read', 'memberships.read', 'branches.read', 'departments.read', 'roles.read', 'settings.read');
insert into public.role_permissions (role_id, permission_key)
select 'bbbb0002-bbbb-bbbb-bbbb-bbbbbbbbbbbb', key
from public.permissions
where key in ('organizations.read', 'memberships.read', 'branches.read', 'departments.read', 'roles.read', 'settings.read');

insert into public.role_assignments (organization_id, membership_id, role_id, scope_type)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   (select id from public.organization_memberships where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
   'aaaa0002-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'organization'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   (select id from public.organization_memberships where organization_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
   'bbbb0002-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'organization');

set local role anon;
select throws_ok(
  $$select * from public.organizations$$,
  '42501',
  null,
  'anon has no organization grant'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select slug from public.organizations order by slug$$,
  array['org-a']::text[],
  'a member sees only their organization'
);

select results_eq(
  $$select organization_id::text from public.organization_memberships order by organization_id$$,
  array['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa']::text[],
  'a member cannot read memberships from another organization'
);

select throws_ok(
  $$insert into public.organizations (slug, name) values ('forbidden', 'Forbidden')$$,
  '42501',
  null,
  'client cannot create organization roots in Phase 0'
);

select results_eq(
  $$insert into public.profiles (id, display_name)
    values ('11111111-1111-1111-1111-111111111111', 'Owner')
    returning id::text$$,
  array['11111111-1111-1111-1111-111111111111']::text[],
  'a user can create only their own profile'
);

select throws_ok(
  $$insert into public.profiles (id, display_name)
    values ('22222222-2222-2222-2222-222222222222', 'Other')$$,
  '42501',
  null,
  'a user cannot create another user profile'
);

select is_empty(
  $$update public.profiles
    set display_name = 'tampered'
    where id = '22222222-2222-2222-2222-222222222222'
    returning id$$,
  'a user cannot update another user profile'
);

select results_eq(
  $$update public.profiles
    set display_name = 'Owner Updated'
    where id = '11111111-1111-1111-1111-111111111111'
    returning display_name$$,
  array['Owner Updated']::text[],
  'a user can update their own profile'
);

select throws_ok(
  $$delete from public.profiles where id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'profile deletion is not granted in Phase 0'
);

select throws_ok(
  $$insert into public.organization_memberships (organization_id, user_id)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111')$$,
  '42501',
  null,
  'a user cannot assign themselves to another organization'
);

select throws_ok(
  $$insert into public.organization_memberships (organization_id, user_id)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222')$$,
  '42501',
  null,
  'a user cannot add another user to an organization'
);

select throws_ok(
  $$update public.organization_memberships
    set status = 'suspended'
    where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and user_id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'a user cannot update membership status'
);

select throws_ok(
  $$delete from public.organization_memberships
    where organization_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and user_id = '11111111-1111-1111-1111-111111111111'$$,
  '42501',
  null,
  'a user cannot delete a membership'
);

select throws_ok(
  $$update public.organizations
    set name = 'tampered'
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501',
  null,
  'a user cannot update another organization'
);

select throws_ok(
  $$delete from public.organizations where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501',
  null,
  'a user cannot delete another organization'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$select * from public.organizations where slug = 'org-a'$$,
  'a user from another organization sees no rows from org A'
);

select * from finish();
rollback;
