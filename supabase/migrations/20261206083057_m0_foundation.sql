-- M0.2 foundation: schemas, extensions, the API's roles and two trigger helpers.
-- docs/architecture/database-ownership.md §2–§4; docs/contracts/data/functions.md › Helper functions.

-- Schemas. None is exposed through the Data API (D-111), and nobody gets anything on them by default: each later
-- migration grants usage with the first object that needs it.
create schema if not exists app;
create schema if not exists private;
create schema if not exists audit;
revoke all on schema app, private, audit from public;

-- Postgres lets PUBLIC execute every new function. From here on, a function that postgres creates is executable by
-- nobody until its migration grants it.
alter default privileges for role postgres revoke execute on functions from public;

-- Schema public stays empty (database-ownership §2), but Supabase's defaults there give request roles rights on any
-- new table (truncate among them, which RLS does not cover). Should an object ever land in public by mistake (a name
-- written without its schema), it reaches nobody. pgTAP checks that public holds nothing.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;

-- Extensions from the roadmap (M0.2), except pg_net (D-197). Versions are not pinned: Supabase installs its default.
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists vector with schema extensions;
create extension if not exists pgmq;
create extension if not exists pg_cron with schema pg_catalog;
-- pg_net waits for M1.2b (D-197): on Supabase it lets anon and authenticated call net.http_get and net.http_post.

-- Roles. Roles belong to the whole cluster and survive a database reset, so they are created only when missing.
-- veryheard_api is the API's login: NOINHERIT and set-only memberships, so it can do nothing until it runs
-- `set local role authenticated` (or anon, or service_worker). Its password is set once per environment by Gordon
-- (docs/delivery/runbooks/supabase.md), never here.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'veryheard_api') then
    create role veryheard_api login noinherit;
  end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'service_worker') then
    create role service_worker nologin;
  end if;
end
$$;

alter role veryheard_api with login noinherit;
alter role service_worker with nologin;

-- Postgres 16+ grant options: membership never passes privileges (inherit false); veryheard_api only switches to
-- the role (set true). Spike (a) in docs/architecture/decisions/stack-and-architecture.md.
grant authenticated, anon, service_worker to veryheard_api with inherit false, set true;

-- A role that already existed (created by hand, or left from an earlier attempt) keeps whatever it had, so the
-- migration stops unless both roles are exactly what the lines above describe. pgTAP runs only in CI on a fresh
-- database (D-195); on staging and production this block is the check.
do $$
declare
  v_set text[];
  v_usage text[];
begin
  if exists (
    select 1 from pg_catalog.pg_roles
    where rolname in ('veryheard_api', 'service_worker')
      and (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls)
  ) then
    raise exception 'veryheard_api or service_worker holds superuser, createrole, createdb, replication or bypassrls';
  end if;

  select pg_catalog.array_agg(rolname::text order by rolname::text) into v_set
  from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_api', oid, 'SET');
  if v_set is distinct from array['anon', 'authenticated', 'service_worker', 'veryheard_api'] then
    raise exception 'veryheard_api can set role to %, expected anon, authenticated and service_worker only', v_set;
  end if;

  select pg_catalog.array_agg(rolname::text order by rolname::text) into v_usage
  from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_api', oid, 'USAGE');
  if v_usage is distinct from array['veryheard_api'] then
    raise exception 'veryheard_api uses the privileges of %, expected none but its own', v_usage;
  end if;

  -- Re-running the grant does not clear an admin option an older grant left behind; with it, the API login could
  -- change who belongs to anon, authenticated or service_worker.
  if exists (select 1 from pg_catalog.pg_auth_members where member = 'veryheard_api'::regrole and admin_option) then
    raise exception 'veryheard_api holds the admin option on one of its memberships';
  end if;

  if exists (select 1 from pg_catalog.pg_auth_members where member = 'service_worker'::regrole) then
    raise exception 'service_worker is a member of another role';
  end if;
end
$$;

-- Trigger helpers. Plain plpgsql (not security definer); executable by nobody, since a trigger fires without
-- execute.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function private.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'P0001',
    message = 'FORBIDDEN',
    detail = pg_catalog.format('%s on %I.%I is not allowed: the table is append-only', tg_op, tg_table_schema, tg_table_name);
end;
$$;

revoke execute on function private.set_updated_at(), private.forbid_mutation() from public, anon, authenticated;
