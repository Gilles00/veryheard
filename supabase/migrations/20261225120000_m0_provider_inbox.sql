-- M0.8 provider ingest: webhook-ingest's login role, the provider inbox, the function that fills it and queue inbox.
-- docs/contracts/data/platform-internals.md › Provider ingest; docs/contracts/data/functions.md › Provider ingest;
-- docs/architecture/events-and-jobs.md §5; D-116, D-231.

-- veryheard_ingest is webhook-ingest's login (D-231). The Data API is off (D-111), so the edge function connects
-- through the pooler and can do one thing: call private.ingest_provider_event. It belongs to no role. Its password is
-- set once per environment by Gordon (D-198, docs/delivery/runbooks/supabase.md), never here.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'veryheard_ingest') then
    create role veryheard_ingest login noinherit;
  end if;
end
$$;

alter role veryheard_ingest with login noinherit;
-- The function answers in milliseconds; a stuck statement must not hold a pooler connection past the provider's
-- timeout.
alter role veryheard_ingest set statement_timeout = '2s';

-- A role that already existed keeps whatever it had, so the migration stops unless it is exactly what this file
-- describes (pgTAP runs only in CI on a fresh database, D-195; on staging and production this block is the check).
do $$
declare
  v_set text[];
  v_usage text[];
begin
  if exists (
    select 1 from pg_catalog.pg_roles
    where rolname = 'veryheard_ingest'
      and (rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls)
  ) then
    raise exception 'veryheard_ingest holds superuser, createrole, createdb, replication or bypassrls';
  end if;

  if exists (select 1 from pg_catalog.pg_auth_members where member = 'veryheard_ingest'::regrole) then
    raise exception 'veryheard_ingest is a member of another role';
  end if;

  -- Nobody may hold veryheard_ingest's privileges, or every member could write "verified" events. The one expected row
  -- is the admin membership Postgres 16+ gives the role that created it (the migration's role).
  if exists (
    select 1 from pg_catalog.pg_auth_members
    where roleid = 'veryheard_ingest'::regrole
      and member <> (select oid from pg_catalog.pg_roles where rolname = current_user)
  ) then
    raise exception 'another role is a member of veryheard_ingest';
  end if;

  -- Before the grants below it holds nothing: no grant, owned object, policy or default privilege, in any database.
  if exists (
    select 1 from pg_catalog.pg_shdepend
    where refclassid = 'pg_catalog.pg_authid'::regclass and refobjid = 'veryheard_ingest'::regrole
  ) or exists (select 1 from pg_catalog.pg_default_acl where defaclrole = 'veryheard_ingest'::regrole) then
    raise exception 'veryheard_ingest already holds privileges, objects or default privileges';
  end if;

  select pg_catalog.array_agg(rolname::text order by rolname::text) into v_set
  from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_ingest', oid, 'SET');
  select pg_catalog.array_agg(rolname::text order by rolname::text) into v_usage
  from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_ingest', oid, 'USAGE');
  if v_set is distinct from array['veryheard_ingest'] or v_usage is distinct from array['veryheard_ingest'] then
    raise exception 'veryheard_ingest can set or use roles %, %; expected only itself', v_set, v_usage;
  end if;
end
$$;

-- The inbox. RLS forced with no policies and no grants: only the security definer function below, owned by postgres
-- (which bypasses RLS on Supabase), writes it; jobs.inbox gets its own function when it is built. org_id has no
-- foreign key until app.organizations exists. Retention (payload nulled after 7 days, rows deleted 30 days after
-- processing) comes with jobs.inbox.
create table private.provider_inbox (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  provider text not null check (provider in ('stripe', 'meta', 'email', 'voice', 'sms')),
  provider_event_id text not null check (provider_event_id ~ '^[!-~]{1,255}$'),
  org_id uuid,
  payload jsonb check (payload is null or pg_catalog.jsonb_typeof(payload) = 'object'),
  received_at timestamptz not null default pg_catalog.now(),
  processed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  error text check (pg_catalog.char_length(error) <= 500),
  unique (provider, provider_event_id)
);

alter table private.provider_inbox enable row level security, force row level security;

revoke all on table private.provider_inbox from public, anon, authenticated, service_role;

-- Queue inbox (pgmq); jobs.inbox consumes it. Nobody but the owner reaches its tables until then: Supabase's default
-- privileges in schema pgmq also give pg_monitor select on new queue tables, so it is revoked too.
select pgmq.create('inbox');
revoke all on table pgmq.q_inbox, pgmq.a_inbox from public, anon, authenticated, service_role, pg_monitor;

-- Stores one provider event whose signature webhook-ingest has verified, and queues its id, in one transaction.
-- Returns true when stored, false for a replay (same provider and event id), which changes and queues nothing.
--
-- Every type is written pg_catalog.<type> (D-199). The function inserts into pgmq.q_inbox itself rather than calling
-- pgmq.send: code it calls inherits search_path = '', under which a temporary look-alike type would catch pgmq's
-- unqualified type names and run as the owner. pgTAP reads the message back with pgmq.read, so a pgmq upgrade that
-- changes the queue table fails CI.
create function private.ingest_provider_event(p_provider text, p_event_id text, p_payload jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id pg_catalog.uuid;
begin
  if p_provider is null or p_provider not in ('stripe', 'meta', 'email', 'voice', 'sms') then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_provider must be stripe, meta, email, voice or sms';
  end if;
  if p_event_id is null or p_event_id !~ '^[!-~]{1,255}$' then
    raise exception using
      errcode = 'P0001',
      message = 'VALIDATION_FAILED',
      detail = 'p_event_id must be 1 to 255 printable ASCII characters without spaces';
  end if;
  if p_payload is null or pg_catalog.jsonb_typeof(p_payload) <> 'object'
     or pg_catalog.octet_length(p_payload::pg_catalog.text) > 2097152 then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_payload must be a JSON object of at most 2 MiB';
  end if;

  insert into private.provider_inbox (provider, provider_event_id, payload)
  values (p_provider, p_event_id, p_payload)
  on conflict (provider, provider_event_id) do nothing
  returning id into v_id;

  if v_id is null then
    return false;
  end if;

  insert into pgmq.q_inbox (vt, message)
  values (pg_catalog.now(), pg_catalog.jsonb_build_object('inbox_id', v_id, 'provider', p_provider));
  return true;
end;
$$;

revoke execute on function private.ingest_provider_event(text, text, jsonb)
  from public, anon, authenticated, service_role;

grant usage on schema private to veryheard_ingest;
grant execute on function private.ingest_provider_event(text, text, jsonb) to veryheard_ingest;
