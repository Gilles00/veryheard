-- M0.3 request pipeline: idempotency keys, rate-limit buckets, request nonces and cron runs, the functions that reach
-- them, and the hourly sweep. docs/contracts/data/platform-internals.md; docs/contracts/data/functions.md › Request
-- pipeline functions; D-131, D-199.

-- Tables. RLS forced with no policies and no grants: only the security definer functions below, owned by postgres
-- (which bypasses RLS on Supabase), read or write them.
--
-- Definer bodies write every type as pg_catalog.<type> and read the caller with private.uid(): with search_path = ''
-- Postgres still looks type names up in the session's temporary schema first, so an unqualified type (or
-- auth.uid()'s unqualified casts) could let a temporary look-alike type run code as the owner (D-199).

create table private.idempotency_keys (
  actor_id uuid not null,
  route text not null check (length(route) between 1 and 200),
  key uuid not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  status_code smallint not null check (status_code between 200 and 299),
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor_id, route, key)
);
create index idempotency_keys_created_at_idx on private.idempotency_keys (created_at);

-- One count per key, limit and window, so a second limit used on a key can never shorten or reset the first.
-- hits: times of the allowed requests still inside the window, oldest first. expires_at: when the newest leaves it.
create table private.rate_limit_buckets (
  key text not null check (length(key) <= 200 and key ~ '^[a-z][a-z0-9_]*:[A-Za-z0-9_.:-]+$'),
  hit_limit integer not null check (hit_limit between 1 and 1000),
  window_seconds integer not null check (window_seconds between 1 and 604800),
  hits timestamptz[] not null check (cardinality(hits) <= hit_limit),
  expires_at timestamptz not null,
  primary key (key, hit_limit, window_seconds)
);
create index rate_limit_buckets_expires_at_idx on private.rate_limit_buckets (expires_at);

create table private.request_nonces (
  nonce text primary key check (length(nonce) between 16 and 256 and nonce ~ '^[A-Za-z0-9+/=_.:-]+$'),
  seen_at timestamptz not null default now()
);
create index request_nonces_seen_at_idx on private.request_nonces (seen_at);

create table private.cron_runs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  job text not null check (length(job) between 1 and 100),
  started_at timestamptz not null,
  finished_at timestamptz,
  result jsonb,
  check (finished_at >= started_at)
);
create index cron_runs_job_started_at_idx on private.cron_runs (job, started_at);

alter table private.idempotency_keys enable row level security, force row level security;
alter table private.rate_limit_buckets enable row level security, force row level security;
alter table private.request_nonces enable row level security, force row level security;
alter table private.cron_runs enable row level security, force row level security;

revoke all on table private.idempotency_keys, private.rate_limit_buckets, private.request_nonces, private.cron_runs
  from public, anon, authenticated, service_role;

-- The caller's user id from the request's claims (set by Django per request, D-113), or null. Plain SQL with its own
-- empty search_path, so it is never inlined into a caller; executable by nobody, since definer functions run it as
-- its owner.
create function private.uid()
returns pg_catalog.uuid
language sql
stable
set search_path = ''
as $$
  select (nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::pg_catalog.jsonb ->> 'sub')::pg_catalog.uuid
$$;

-- Exact rolling window (D-199): allowed while fewer than p_limit requests were allowed in the last p_window_seconds,
-- and then this one is counted. A refused request is not counted; retry_after_seconds says when the oldest counted
-- request leaves the window. Keys are <scope>:<subject>; email, IP and device subjects arrive as an HMAC.
create function private.rate_limit_hit(
  p_key text,
  p_limit integer,
  p_window_seconds integer,
  out allowed boolean,
  out retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now pg_catalog.timestamptz := pg_catalog.now();
  v_window interval;
  v_hits pg_catalog.timestamptz[];
  v_tries integer := 0;
begin
  if p_key is null or pg_catalog.length(p_key) > 200 or p_key !~ '^[a-z][a-z0-9_]*:[A-Za-z0-9_.:-]+$' then
    raise exception using
      errcode = 'P0001',
      message = 'VALIDATION_FAILED',
      detail = 'p_key must be <scope>:<subject> (scope a-z0-9_, subject A-Za-z0-9_.:-), at most 200 characters';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_limit must be 1 to 1000';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 604800 then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_window_seconds must be 1 to 604800';
  end if;
  v_window := pg_catalog.make_interval(secs => p_window_seconds);

  -- The row lock makes concurrent requests on one count go one after another. If the sweep deletes the row between
  -- the insert and the lock, the select finds nothing and the loop inserts it again.
  loop
    insert into private.rate_limit_buckets (key, hit_limit, window_seconds, hits, expires_at)
    values (p_key, p_limit, p_window_seconds, '{}', v_now)
    on conflict (key, hit_limit, window_seconds) do nothing;

    select b.hits into v_hits
    from private.rate_limit_buckets b
    where b.key = p_key and b.hit_limit = p_limit and b.window_seconds = p_window_seconds
    for update;
    exit when found;

    v_tries := v_tries + 1;
    if v_tries >= 3 then
      raise exception using errcode = 'P0001', message = 'CONFLICT', detail = 'the key was removed while counting';
    end if;
  end loop;

  -- Keep the newest p_limit requests still inside the window, oldest first.
  select pg_catalog.array_agg(w.h order by w.h) into v_hits
  from (
    select u.h
    from pg_catalog.unnest(v_hits) as u(h)
    where u.h > v_now - v_window
    order by u.h desc
    limit p_limit
  ) as w;
  v_hits := coalesce(v_hits, '{}');

  if pg_catalog.cardinality(v_hits) < p_limit then
    allowed := true;
    retry_after_seconds := 0;
    v_hits := v_hits || v_now;
  else
    allowed := false;
    retry_after_seconds := greatest(1, pg_catalog.ceil(extract(epoch from v_hits[1] + v_window - v_now))::integer);
  end if;

  update private.rate_limit_buckets b
  set hits = v_hits,
      expires_at = (select pg_catalog.max(u.h) from pg_catalog.unnest(v_hits) as u(h)) + v_window
  where b.key = p_key and b.hit_limit = p_limit and b.window_seconds = p_window_seconds;
end;
$$;

-- Idempotency (D-199): both calls run inside the request's one transaction; the route is the method and the concrete
-- path, so another organisation's path is another key. begin locks (caller, route, key) until that transaction ends
-- and returns null (new) or the stored response; finish, called last, stores a 2xx response. A failed request rolls
-- back and stores nothing; a duplicate in flight waits on the lock, then replays.
create function private.idempotency_begin(p_route text, p_key uuid, p_request_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor pg_catalog.uuid := private.uid();
  v_row private.idempotency_keys;
begin
  if v_actor is null then
    raise exception using errcode = 'P0001', message = 'NOT_AUTHENTICATED', detail = 'idempotency needs a caller';
  end if;
  if p_route is null or pg_catalog.length(p_route) not between 1 and 200 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_route must be 1 to 200 characters';
  end if;
  if p_key is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_key is required';
  end if;
  if p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_request_hash must be SHA-256 hex';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('private.idempotency_keys'),
    pg_catalog.hashtext(v_actor::pg_catalog.text || ' ' || p_route || ' ' || p_key::pg_catalog.text)
  );

  -- A key older than 24 hours counts as new, whether or not the sweep has run.
  delete from private.idempotency_keys k
  where k.actor_id = v_actor and k.route = p_route and k.key = p_key
    and k.created_at <= pg_catalog.now() - interval '24 hours';

  select k.* into v_row
  from private.idempotency_keys k
  where k.actor_id = v_actor and k.route = p_route and k.key = p_key;
  if not found then
    return null;
  end if;

  if v_row.request_hash <> p_request_hash then
    raise exception using
      errcode = 'P0001', message = 'IDEMPOTENCY_MISMATCH', detail = 'the key was used with a different request';
  end if;
  return pg_catalog.jsonb_build_object('status_code', v_row.status_code, 'response', v_row.response);
end;
$$;

create function private.idempotency_finish(
  p_route text, p_key uuid, p_request_hash text, p_status_code integer, p_response jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor pg_catalog.uuid := private.uid();
begin
  if v_actor is null then
    raise exception using errcode = 'P0001', message = 'NOT_AUTHENTICATED', detail = 'idempotency needs a caller';
  end if;
  if p_route is null or pg_catalog.length(p_route) not between 1 and 200 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_route must be 1 to 200 characters';
  end if;
  if p_key is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_key is required';
  end if;
  if p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_request_hash must be SHA-256 hex';
  end if;
  if p_status_code is null or p_status_code not between 200 and 299 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'only 2xx responses are stored';
  end if;
  if p_response is null then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_response is required';
  end if;

  insert into private.idempotency_keys (actor_id, route, key, request_hash, status_code, response)
  values (v_actor, p_route, p_key, p_request_hash, p_status_code, p_response)
  on conflict (actor_id, route, key) do nothing;
  if not found then
    raise exception using errcode = 'P0001', message = 'CONFLICT', detail = 'a response is already stored for the key';
  end if;
end;
$$;

-- /internal/* replay check, after the signature check (D-199). true = seen before: refuse the request.
create function private.nonce_seen(p_nonce text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_nonce is null or pg_catalog.length(p_nonce) not between 16 and 256 or p_nonce !~ '^[A-Za-z0-9+/=_.:-]+$' then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_nonce must be 16 to 256 characters of A-Za-z0-9+/=_.:-';
  end if;

  insert into private.request_nonces (nonce, seen_at)
  values (p_nonce, pg_catalog.now())
  on conflict (nonce) do nothing;
  return not found;
end;
$$;

-- Hourly sweep. Refuses a p_now later than now(), so a wrong call cannot drop keys or nonces early. Nonces are kept
-- 15 minutes: a signature is accepted 5 minutes either side of its timestamp.
create function private.cleanup_ephemeral(p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started pg_catalog.timestamptz := pg_catalog.clock_timestamp();
  v_keys integer;
  v_nonces integer;
  v_buckets integer;
  v_runs integer;
  v_result pg_catalog.jsonb;
begin
  if p_now is null or p_now > pg_catalog.now() then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_now is required and may not be later than now()';
  end if;

  delete from private.idempotency_keys where created_at <= p_now - interval '24 hours';
  get diagnostics v_keys = row_count;
  delete from private.request_nonces where seen_at <= p_now - interval '15 minutes';
  get diagnostics v_nonces = row_count;
  delete from private.rate_limit_buckets where expires_at <= p_now;
  get diagnostics v_buckets = row_count;
  delete from private.cron_runs where started_at <= p_now - interval '30 days';
  get diagnostics v_runs = row_count;

  v_result := pg_catalog.jsonb_build_object(
    'now', p_now,
    'idempotency_keys', v_keys,
    'request_nonces', v_nonces,
    'rate_limit_buckets', v_buckets,
    'cron_runs', v_runs
  );
  insert into private.cron_runs (job, started_at, finished_at, result)
  values ('cleanup_ephemeral', v_started, pg_catalog.clock_timestamp(), v_result);
  return v_result;
end;
$$;

-- Grants (D-199). Usage on private reaches no other object: tables grant nothing, and every function is executable
-- by nobody unless granted (M0.2 default privileges, plus the revoke below).
revoke execute on function
  private.uid(),
  private.rate_limit_hit(text, integer, integer),
  private.idempotency_begin(text, uuid, text),
  private.idempotency_finish(text, uuid, text, integer, jsonb),
  private.nonce_seen(text),
  private.cleanup_ephemeral(timestamptz)
from public, anon, authenticated, service_role;

grant usage on schema private to anon, authenticated, service_worker;
grant execute on function private.rate_limit_hit(text, integer, integer) to anon, authenticated, service_worker;
grant execute on function
  private.idempotency_begin(text, uuid, text),
  private.idempotency_finish(text, uuid, text, integer, jsonb)
to authenticated;
grant execute on function private.nonce_seen(text), private.cleanup_ephemeral(timestamptz) to service_worker;

-- Hourly at minute 17, off the top of the hour; runs as the migration's role (postgres).
select cron.schedule('cleanup_ephemeral', '17 * * * *', 'select private.cleanup_ephemeral(pg_catalog.now())');
