-- Phase 1A: Foundation Runtime
-- This migration contains only reusable platform foundation primitives.
-- It does not create business-module tables or seed demo/application data.

begin;

-- Normalize the membership lifecycle to the Phase 1A contract.
alter table public.organization_memberships
  drop constraint if exists organization_memberships_status_check;

update public.organization_memberships
set status = 'pending'
where status = 'invited';

update public.organization_memberships
set status = 'revoked'
where status = 'removed';

alter table public.organization_memberships
  alter column status set default 'pending';

alter table public.organization_memberships
  add constraint organization_memberships_status_check
  check (status in ('pending', 'active', 'suspended', 'revoked'));

alter table public.organization_memberships
  add constraint organization_memberships_id_organization_unique
  unique (organization_id, id);

alter table public.organizations
  add constraint organizations_slug_lowercase_check
  check (slug = lower(slug));

create unique index if not exists organizations_slug_lowercase_unique_idx
  on public.organizations (lower(slug));

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, id),
  unique (organization_id, slug),
  check (slug = lower(slug))
);

comment on table public.branches is
  'Tenant-scoped organizational branch. The composite key supports safe child FKs.';

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid not null,
  slug text not null,
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, id),
  unique (organization_id, branch_id, slug),
  foreign key (organization_id, branch_id)
    references public.branches(organization_id, id)
    on delete restrict,
  check (slug = lower(slug))
);

comment on table public.departments is
  'Tenant-scoped department whose branch FK cannot cross organization boundaries.';

create table public.permissions (
  key text primary key,
  description text not null,
  created_at timestamptz not null default timezone('utc', now())
);

comment on table public.permissions is
  'Platform permission catalog only; no business-module permissions are defined here.';

insert into public.permissions (key, description)
values
  ('organizations.read', 'Read the current organization'),
  ('organizations.manage', 'Update organization settings'),
  ('memberships.read', 'Read organization memberships'),
  ('memberships.manage', 'Invite, update, and revoke memberships'),
  ('branches.read', 'Read branches within the authorized scope'),
  ('branches.manage', 'Create, update, and delete branches'),
  ('departments.read', 'Read departments within the authorized scope'),
  ('departments.manage', 'Create, update, and delete departments'),
  ('roles.read', 'Read roles and role assignments'),
  ('roles.manage', 'Manage roles, permissions, and assignments'),
  ('settings.read', 'Read platform settings'),
  ('settings.manage', 'Manage platform settings')
on conflict (key) do nothing;

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  key text not null,
  name text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, id),
  unique (organization_id, key),
  check (key = lower(key))
);

comment on table public.roles is
  'Tenant-scoped roles. Foundation creates only owner/admin/member platform roles during onboarding.';

create table public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (role_id, permission_key)
);

create table public.role_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  membership_id uuid not null,
  role_id uuid not null,
  scope_type text not null
    check (scope_type in ('organization', 'branch', 'department')),
  branch_id uuid,
  department_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  foreign key (organization_id, membership_id)
    references public.organization_memberships(organization_id, id)
    on delete cascade,
  foreign key (organization_id, role_id)
    references public.roles(organization_id, id)
    on delete cascade,
  foreign key (organization_id, branch_id)
    references public.branches(organization_id, id)
    on delete cascade,
  foreign key (organization_id, department_id)
    references public.departments(organization_id, id)
    on delete cascade,
  unique nulls not distinct (membership_id, role_id, scope_type, branch_id, department_id),
  check (
    (scope_type = 'organization' and branch_id is null and department_id is null)
    or (scope_type = 'branch' and branch_id is not null and department_id is null)
    or (scope_type = 'department' and branch_id is not null and department_id is not null)
  )
);

comment on table public.role_assignments is
  'Tenant-bound role assignment with explicit organization, branch, or department scope.';

create index branches_organization_id_idx on public.branches using btree (organization_id);
create index departments_organization_id_idx on public.departments using btree (organization_id);
create index departments_branch_id_idx on public.departments using btree (branch_id);
create index roles_organization_id_idx on public.roles using btree (organization_id);
create index role_assignments_organization_id_idx
  on public.role_assignments using btree (organization_id);
create index role_assignments_membership_id_idx
  on public.role_assignments using btree (membership_id);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function private.prevent_tenant_key_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception using
      errcode = '23514',
      message = 'organization_id is immutable';
  end if;

  return new;
end;
$$;

create or replace function private.prevent_membership_user_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception using
      errcode = '23514',
      message = 'membership user_id is immutable';
  end if;
  return new;
end;
$$;

create or replace function private.has_permission(
  target_organization_id uuid,
  target_permission_key text,
  requested_branch_id uuid default null,
  requested_department_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships as membership
    join public.role_assignments as assignment
      on assignment.organization_id = membership.organization_id
     and assignment.membership_id = membership.id
    join public.role_permissions as role_permission
      on role_permission.role_id = assignment.role_id
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and role_permission.permission_key = target_permission_key
      and (
        assignment.scope_type = 'organization'
        or (
          assignment.scope_type = 'branch'
          and requested_branch_id is not null
          and assignment.branch_id = requested_branch_id
        )
        or (
          assignment.scope_type = 'department'
          and requested_department_id is not null
          and assignment.branch_id = requested_branch_id
          and assignment.department_id = requested_department_id
        )
      )
  );
$$;

comment on function private.has_permission(uuid, text, uuid, uuid) is
  'Server/RLS authorization primitive. Organization is checked before role scope.';

create or replace function private.is_organization_owner(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships as membership
    join public.role_assignments as assignment
      on assignment.organization_id = membership.organization_id
     and assignment.membership_id = membership.id
    join public.roles as role
      on role.organization_id = assignment.organization_id
     and role.id = assignment.role_id
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and assignment.scope_type = 'organization'
      and role.key = 'organization_owner'
  );
$$;

comment on function private.is_organization_owner(uuid) is
  'Internal RLS helper used to prevent non-owners from granting the owner role.';

create table private.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  action text not null,
  resource text not null,
  resource_id uuid,
  before jsonb,
  after jsonb,
  occurred_at timestamptz not null default timezone('utc', now()),
  correlation_id uuid,
  request_metadata jsonb not null default '{}'::jsonb
);

comment on table private.audit_logs is
  'Append-oriented server/database audit trail. It is intentionally outside exposed schemas.';

create index audit_logs_organization_id_occurred_at_idx
  on private.audit_logs using btree (organization_id, occurred_at desc);
create index audit_logs_resource_idx
  on private.audit_logs using btree (resource, resource_id);

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_organization_id uuid;
  audit_resource_id uuid;
  correlation_value text;
begin
  if tg_table_name = 'organizations' then
    audit_organization_id = coalesce(new.id, old.id);
    audit_resource_id = coalesce(new.id, old.id);
  else
    audit_organization_id = coalesce(new.organization_id, old.organization_id);
    audit_resource_id = coalesce(new.id, old.id);
  end if;

  correlation_value = nullif(current_setting('app.correlation_id', true), '');

  insert into private.audit_logs (
    actor_user_id,
    organization_id,
    action,
    resource,
    resource_id,
    before,
    after,
    correlation_id
  )
  values (
    (select auth.uid()),
    audit_organization_id,
    lower(tg_op),
    tg_table_name,
    audit_resource_id,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end,
    case
      when correlation_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then correlation_value::uuid
    end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.create_organization(
  input_slug text,
  input_name text,
  input_locale text default 'ar'
)
returns public.organizations
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  new_organization public.organizations;
  owner_role_id uuid;
  admin_role_id uuid;
  member_role_id uuid;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;

  if input_slug is null or input_slug !~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$' then
    raise exception using errcode = '22023', message = 'slug must be lowercase kebab-case';
  end if;

  if input_name is null or length(btrim(input_name)) < 2 then
    raise exception using errcode = '22023', message = 'organization name is required';
  end if;

  if input_locale not in ('ar', 'fr', 'en') then
    raise exception using errcode = '22023', message = 'unsupported locale';
  end if;

  insert into public.organizations (slug, name, default_locale)
  values (input_slug, btrim(input_name), input_locale)
  returning * into new_organization;

  insert into public.roles (organization_id, key, name, is_system)
  values (new_organization.id, 'organization_owner', 'Organization Owner', true)
  returning id into owner_role_id;

  insert into public.roles (organization_id, key, name, is_system)
  values (new_organization.id, 'organization_admin', 'Organization Admin', true)
  returning id into admin_role_id;

  insert into public.roles (organization_id, key, name, is_system)
  values (new_organization.id, 'member', 'Member', true)
  returning id into member_role_id;

  insert into public.role_permissions (role_id, permission_key)
  select owner_role_id, key from public.permissions;

  insert into public.role_permissions (role_id, permission_key)
  select admin_role_id, key
  from public.permissions
  where key not in ('organizations.manage');

  insert into public.role_permissions (role_id, permission_key)
  values
    (member_role_id, 'organizations.read'),
    (member_role_id, 'memberships.read'),
    (member_role_id, 'branches.read'),
    (member_role_id, 'departments.read'),
    (member_role_id, 'roles.read'),
    (member_role_id, 'settings.read');

  insert into public.organization_memberships (organization_id, user_id, status)
  values (new_organization.id, actor_id, 'active');

  insert into public.role_assignments (
    organization_id,
    membership_id,
    role_id,
    scope_type
  )
  select new_organization.id, membership.id, owner_role_id, 'organization'
  from public.organization_memberships as membership
  where membership.organization_id = new_organization.id
    and membership.user_id = actor_id;

  insert into public.profiles (id, preferred_locale)
  values (actor_id, input_locale)
  on conflict (id) do update
  set preferred_locale = excluded.preferred_locale,
      updated_at = timezone('utc', now());

  return new_organization;
end;
$$;

create or replace function public.invite_membership(
  input_organization_id uuid,
  input_email text,
  input_role_key text default 'member'
)
returns public.organization_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  target_user_id uuid;
  target_role_id uuid;
  new_membership public.organization_memberships;
begin
  if actor_id is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;

  if not (select private.has_permission(input_organization_id, 'memberships.manage')) then
    raise exception using errcode = '42501', message = 'membership management permission required';
  end if;

  select id into target_user_id
  from auth.users
  where lower(email) = lower(btrim(input_email))
  limit 1;

  if target_user_id is null then
    raise exception using errcode = '22023', message = 'target user does not exist';
  end if;

  select id into target_role_id
  from public.roles
  where organization_id = input_organization_id
    and key = lower(btrim(input_role_key));

  if target_role_id is null then
    raise exception using errcode = '22023', message = 'target role does not exist';
  end if;

  insert into public.organization_memberships (organization_id, user_id, status)
  values (input_organization_id, target_user_id, 'pending')
  on conflict (organization_id, user_id)
  do update set status = 'pending'
  returning * into new_membership;

  insert into public.role_assignments (
    organization_id,
    membership_id,
    role_id,
    scope_type
  )
  values (input_organization_id, new_membership.id, target_role_id, 'organization')
  on conflict (membership_id, role_id, scope_type, branch_id, department_id)
  do nothing;

  return new_membership;
end;
$$;

create or replace function public.update_membership_status(
  input_organization_id uuid,
  input_membership_id uuid,
  input_status text
)
returns public.organization_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_membership public.organization_memberships;
begin
  if input_status not in ('pending', 'active', 'suspended', 'revoked') then
    raise exception using errcode = '22023', message = 'unsupported membership status';
  end if;

  if not (select private.has_permission(input_organization_id, 'memberships.manage')) then
    raise exception using errcode = '42501', message = 'membership management permission required';
  end if;

  update public.organization_memberships
  set status = input_status
  where id = input_membership_id
    and organization_id = input_organization_id
  returning * into updated_membership;

  if updated_membership.id is null then
    raise exception using errcode = '40400', message = 'membership not found';
  end if;

  return updated_membership;
end;
$$;

revoke all on function public.invite_membership(uuid, text, text) from public;
revoke all on function public.update_membership_status(uuid, uuid, text) from public;
grant execute on function public.invite_membership(uuid, text, text) to authenticated;
grant execute on function public.update_membership_status(uuid, uuid, text) to authenticated;

-- Triggers capture platform mutations without granting users direct audit access.
create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger branches_set_updated_at
  before update on public.branches
  for each row execute function private.set_updated_at();
create trigger departments_set_updated_at
  before update on public.departments
  for each row execute function private.set_updated_at();
create trigger roles_set_updated_at
  before update on public.roles
  for each row execute function private.set_updated_at();

create trigger memberships_prevent_tenant_key_change
  before update on public.organization_memberships
  for each row execute function private.prevent_membership_user_change();
create trigger branches_prevent_tenant_key_change
  before update on public.branches
  for each row execute function private.prevent_tenant_key_change();
create trigger departments_prevent_tenant_key_change
  before update on public.departments
  for each row execute function private.prevent_tenant_key_change();
create trigger roles_prevent_tenant_key_change
  before update on public.roles
  for each row execute function private.prevent_tenant_key_change();
create trigger assignments_prevent_tenant_key_change
  before update on public.role_assignments
  for each row execute function private.prevent_tenant_key_change();

create trigger organizations_audit
  after insert or update or delete on public.organizations
  for each row execute function private.audit_row_change();
create trigger memberships_audit
  after insert or update or delete on public.organization_memberships
  for each row execute function private.audit_row_change();
create trigger branches_audit
  after insert or update or delete on public.branches
  for each row execute function private.audit_row_change();
create trigger departments_audit
  after insert or update or delete on public.departments
  for each row execute function private.audit_row_change();
create trigger roles_audit
  after insert or update or delete on public.roles
  for each row execute function private.audit_row_change();
create trigger assignments_audit
  after insert or update or delete on public.role_assignments
  for each row execute function private.audit_row_change();

-- Exposed tables are closed first, then only the intended authenticated grants return.
revoke all on table public.organizations from anon, authenticated;
revoke all on table public.organization_memberships from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.branches from anon, authenticated;
revoke all on table public.departments from anon, authenticated;
revoke all on table public.permissions from anon, authenticated;
revoke all on table public.roles from anon, authenticated;
revoke all on table public.role_permissions from anon, authenticated;
revoke all on table public.role_assignments from anon, authenticated;
revoke all on table private.audit_logs from public, anon, authenticated;
revoke all on function private.prevent_membership_user_change() from public;
revoke all on function private.has_permission(uuid, text, uuid, uuid) from public;
revoke all on function private.is_organization_owner(uuid) from public;
revoke all on function private.audit_row_change() from public;
revoke all on function public.create_organization(text, text, text) from public;

grant select, update on table public.organizations to authenticated;
grant select, insert, update, delete on table public.organization_memberships to authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.branches to authenticated;
grant select, insert, update, delete on table public.departments to authenticated;
grant select on table public.permissions to authenticated;
grant select, insert, update, delete on table public.roles to authenticated;
grant select, insert, delete on table public.role_permissions to authenticated;
grant select, insert, update, delete on table public.role_assignments to authenticated;
grant usage on schema private to authenticated;
grant execute on function private.current_user_has_membership(uuid) to authenticated;
grant execute on function private.has_permission(uuid, text, uuid, uuid) to authenticated;
grant execute on function private.is_organization_owner(uuid) to authenticated;
grant execute on function public.create_organization(text, text, text) to authenticated;

-- RLS and Force RLS for every exposed Phase 1A table.
alter table public.organizations enable row level security;
alter table public.organizations force row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_memberships force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.branches enable row level security;
alter table public.branches force row level security;
alter table public.departments enable row level security;
alter table public.departments force row level security;
alter table public.permissions enable row level security;
alter table public.permissions force row level security;
alter table public.roles enable row level security;
alter table public.roles force row level security;
alter table public.role_permissions enable row level security;
alter table public.role_permissions force row level security;
alter table public.role_assignments enable row level security;
alter table public.role_assignments force row level security;
alter table private.audit_logs enable row level security;
alter table private.audit_logs force row level security;

-- Existing Phase 0 policies are replaced with scope-aware policies.
drop policy if exists organizations_select_member on public.organizations;
drop policy if exists memberships_select_same_organization on public.organization_memberships;
drop policy if exists profiles_select_owner on public.profiles;
drop policy if exists profiles_insert_owner on public.profiles;
drop policy if exists profiles_update_owner on public.profiles;

create policy organizations_select_member
  on public.organizations for select to authenticated
  using (
    (select private.current_user_has_membership(id))
    and (select private.has_permission(id, 'organizations.read'))
  );

create policy organizations_update_authorized
  on public.organizations for update to authenticated
  using ((select private.has_permission(id, 'organizations.manage')))
  with check ((select private.has_permission(id, 'organizations.manage')));

create policy memberships_select_authorized
  on public.organization_memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.has_permission(organization_id, 'memberships.read'))
  );

create policy memberships_insert_authorized
  on public.organization_memberships for insert to authenticated
  with check ((select private.has_permission(organization_id, 'memberships.manage')));

create policy memberships_update_authorized
  on public.organization_memberships for update to authenticated
  using ((select private.has_permission(organization_id, 'memberships.manage')))
  with check ((select private.has_permission(organization_id, 'memberships.manage')));

create policy memberships_delete_authorized
  on public.organization_memberships for delete to authenticated
  using ((select private.has_permission(organization_id, 'memberships.manage')));

create policy profiles_select_owner
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_insert_owner
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update_owner
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy branches_select_authorized
  on public.branches for select to authenticated
  using ((select private.has_permission(organization_id, 'branches.read', id, null)));

create policy branches_insert_authorized
  on public.branches for insert to authenticated
  with check ((select private.has_permission(organization_id, 'branches.manage')));

create policy branches_update_authorized
  on public.branches for update to authenticated
  using ((select private.has_permission(organization_id, 'branches.manage', id, null)))
  with check ((select private.has_permission(organization_id, 'branches.manage', id, null)));

create policy branches_delete_authorized
  on public.branches for delete to authenticated
  using ((select private.has_permission(organization_id, 'branches.manage', id, null)));

create policy departments_select_authorized
  on public.departments for select to authenticated
  using ((select private.has_permission(organization_id, 'departments.read', branch_id, id)));

create policy departments_insert_authorized
  on public.departments for insert to authenticated
  with check ((select private.has_permission(organization_id, 'departments.manage', branch_id, null)));

create policy departments_update_authorized
  on public.departments for update to authenticated
  using ((select private.has_permission(organization_id, 'departments.manage', branch_id, id)))
  with check ((select private.has_permission(organization_id, 'departments.manage', branch_id, id)));

create policy departments_delete_authorized
  on public.departments for delete to authenticated
  using ((select private.has_permission(organization_id, 'departments.manage', branch_id, id)));

create policy permissions_select_authenticated
  on public.permissions for select to authenticated
  using (true);

create policy roles_select_member
  on public.roles for select to authenticated
  using ((select private.current_user_has_membership(organization_id)));

create policy roles_insert_authorized
  on public.roles for insert to authenticated
  with check (
    not is_system
    and (select private.has_permission(organization_id, 'roles.manage'))
  );

create policy roles_update_authorized
  on public.roles for update to authenticated
  using (
    not is_system
    and (select private.has_permission(organization_id, 'roles.manage'))
  )
  with check (
    not is_system
    and (select private.has_permission(organization_id, 'roles.manage'))
  );

create policy roles_delete_authorized
  on public.roles for delete to authenticated
  using ((select private.has_permission(organization_id, 'roles.manage')) and not is_system);

create policy role_permissions_select_member
  on public.role_permissions for select to authenticated
  using (
    exists (
      select 1 from public.roles as role
      where role.id = role_id
        and (select private.current_user_has_membership(role.organization_id))
    )
  );

create policy role_permissions_insert_authorized
  on public.role_permissions for insert to authenticated
  with check (
    exists (
      select 1 from public.roles as role
      where role.id = role_id
        and not role.is_system
        and (select private.has_permission(role.organization_id, 'roles.manage'))
    )
  );

create policy role_permissions_delete_authorized
  on public.role_permissions for delete to authenticated
  using (
    exists (
      select 1 from public.roles as role
      where role.id = role_id
        and not role.is_system
        and (select private.has_permission(role.organization_id, 'roles.manage'))
    )
  );

create policy role_assignments_select_member
  on public.role_assignments for select to authenticated
  using (
    exists (
      select 1
      from public.organization_memberships as membership
      where membership.id = membership_id
        and membership.organization_id = organization_id
        and membership.user_id = (select auth.uid())
    )
    or (select private.has_permission(organization_id, 'roles.read'))
  );

create policy role_assignments_insert_authorized
  on public.role_assignments for insert to authenticated
  with check (
    (select private.has_permission(organization_id, 'roles.manage'))
    and exists (
      select 1
      from public.roles as role
      where role.organization_id = organization_id
        and role.id = role_id
        and (
          role.key <> 'organization_owner'
          or (select private.is_organization_owner(organization_id))
        )
    )
  );

create policy role_assignments_update_authorized
  on public.role_assignments for update to authenticated
  using ((select private.has_permission(organization_id, 'roles.manage')))
  with check (
    (select private.has_permission(organization_id, 'roles.manage'))
    and exists (
      select 1
      from public.roles as role
      where role.organization_id = organization_id
        and role.id = role_id
        and (
          role.key <> 'organization_owner'
          or (select private.is_organization_owner(organization_id))
        )
    )
  );

create policy role_assignments_delete_authorized
  on public.role_assignments for delete to authenticated
  using ((select private.has_permission(organization_id, 'roles.manage')));

commit;
