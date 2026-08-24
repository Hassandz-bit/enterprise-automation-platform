-- Phase 0: Foundation and security contract
-- Project: Enterprise Automation Platform
-- Supabase project reference: onliwwdfwijtqkvdjcir
--
-- This migration intentionally creates only the minimum identity and tenant
-- boundary. It does not seed data, create business modules, or expose a
-- service-role path to the browser.

begin;

create extension if not exists pgcrypto;

create schema if not exists private;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  default_locale text not null default 'ar'
    check (default_locale in ('ar', 'fr', 'en')),
  enabled_modules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.organizations is
  'Tenant root. Every future business record must reference this id.';
comment on column public.organizations.enabled_modules is
  'Organization-owned feature flags; authoritative changes require server authorization.';

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'invited', 'suspended', 'removed')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, user_id)
);

comment on table public.organization_memberships is
  'Server-managed membership boundary between auth.users and organizations.';

create index organization_memberships_user_id_idx
  on public.organization_memberships using btree (user_id);
create index organization_memberships_organization_id_idx
  on public.organization_memberships using btree (organization_id);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_locale text not null default 'ar'
    check (preferred_locale in ('ar', 'fr', 'en')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.profiles is
  'User-owned profile preferences; authorization data does not live in user_metadata.';

create or replace function private.current_user_has_membership(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships as membership
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

comment on function private.current_user_has_membership(uuid) is
  'RLS helper. SECURITY DEFINER is private, search_path is pinned, and names are schema-qualified.';

revoke all on function private.current_user_has_membership(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.current_user_has_membership(uuid) to authenticated;

-- RLS is enabled and forced before any client grants are made.
alter table public.organizations enable row level security;
alter table public.organizations force row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_memberships force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;

-- Remove inherited/default client access, then grant only the operations used
-- by the Phase 0 read/profile contract. No client can write memberships or
-- organization roots in this phase.
revoke all on table public.organizations from anon, authenticated;
revoke all on table public.organization_memberships from anon, authenticated;
revoke all on table public.profiles from anon, authenticated;

grant select on table public.organizations to authenticated;
grant select on table public.organization_memberships to authenticated;
grant select, insert, update on table public.profiles to authenticated;

create policy organizations_select_member
  on public.organizations
  for select
  to authenticated
  using ((select private.current_user_has_membership(id)));

create policy memberships_select_same_organization
  on public.organization_memberships
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.current_user_has_membership(organization_id))
  );

create policy profiles_select_owner
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_insert_owner
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update_owner
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

commit;
