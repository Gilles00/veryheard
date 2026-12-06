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
