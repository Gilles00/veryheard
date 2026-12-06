-- M0.3 request pipeline: idempotency keys, rate-limit buckets, request nonces and cron runs, the functions that reach
-- them, and the hourly sweep. docs/contracts/data/platform-internals.md; docs/contracts/data/functions.md › Request
-- pipeline functions; D-131, D-199.

-- Tables. RLS forced with no policies and no grants: only the security definer functions below, owned by postgres
-- (which bypasses RLS on Supabase), read or write them.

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

-- updated_at is when tokens was counted, set by rate_limit_hit; it has no set_updated_at trigger.
create table private.rate_limit_buckets (
  key text primary key check (length(key) <= 200 and key ~ '^[a-z][a-z0-9_]*:[A-Za-z0-9_.:-]+$'),
  tokens numeric not null check (tokens >= 0),
  updated_at timestamptz not null,
  full_at timestamptz not null
);
create index rate_limit_buckets_full_at_idx on private.rate_limit_buckets (full_at);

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

-- Token bucket: p_limit tokens, refilled continuously at p_limit per p_window_seconds. true = allowed (a token taken);
-- false = refuse with 429. Keys are <scope>:<subject>; email, IP and device subjects arrive as an HMAC (D-199).
create function private.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_rate numeric;
  v_tokens numeric;
  v_at timestamptz;
  v_tries integer := 0;
  v_allowed boolean;
begin
  if p_key is null or pg_catalog.length(p_key) > 200 or p_key !~ '^[a-z][a-z0-9_]*:[A-Za-z0-9_.:-]+$' then
    raise exception using
      errcode = 'P0001',
      message = 'VALIDATION_FAILED',
      detail = 'p_key must be <scope>:<subject> (scope a-z0-9_, subject A-Za-z0-9_.:-), at most 200 characters';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100000 then
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_limit must be 1 to 100000';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 604800 then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_window_seconds must be 1 to 604800';
  end if;
  v_rate := p_limit::numeric / p_window_seconds;

  -- The row lock makes concurrent hits on one key count one after another. If the sweep deletes the row between the
  -- insert and the lock, the select finds nothing and the loop inserts it again.
  loop
    insert into private.rate_limit_buckets (key, tokens, updated_at, full_at)
    values (p_key, p_limit, v_now, v_now)
    on conflict (key) do nothing;

    select b.tokens, b.updated_at into v_tokens, v_at
    from private.rate_limit_buckets b
    where b.key = p_key
    for update;
    exit when found;

    v_tries := v_tries + 1;
    if v_tries >= 3 then
      raise exception using errcode = 'P0001', message = 'CONFLICT', detail = 'the bucket was removed while counting';
    end if;
  end loop;

  -- A transaction that started earlier than the last hit counts no time backwards.
  v_tokens := least(p_limit::numeric,
                    v_tokens + greatest(0::numeric, extract(epoch from v_now - v_at)) * v_rate);
  v_at := greatest(v_at, v_now);
  v_allowed := v_tokens >= 1;
  if v_allowed then
    v_tokens := v_tokens - 1;
  end if;

  update private.rate_limit_buckets b
  set tokens = v_tokens,
      updated_at = v_at,
      full_at = v_at + pg_catalog.make_interval(secs => ((p_limit - v_tokens) / v_rate)::double precision)
  where b.key = p_key;

  return v_allowed;
end;
$$;

-- Idempotency (D-199): both calls run inside the request's one transaction. begin locks (caller, route, key) until
-- that transaction ends and returns null (new) or the stored response; finish, called last, stores a 2xx response.
-- A failed request rolls back and stores nothing; a duplicate in flight waits on the lock, then replays.
create function private.idempotency_begin(p_route text, p_key uuid, p_request_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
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
    pg_catalog.hashtext(v_actor::text || ' ' || p_route || ' ' || p_key::text)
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
  v_actor uuid := auth.uid();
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

-- Hourly sweep. Refuses a p_now more than 5 minutes ahead, so a wrong call cannot drop keys or nonces early.
create function private.cleanup_ephemeral(p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started timestamptz := pg_catalog.clock_timestamp();
  v_keys integer;
  v_nonces integer;
  v_buckets integer;
  v_runs integer;
  v_result jsonb;
begin
  if p_now is null or p_now > pg_catalog.now() + interval '5 minutes' then
    raise exception using
      errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'p_now is required and at most 5 minutes ahead';
  end if;

  delete from private.idempotency_keys where created_at <= p_now - interval '24 hours';
  get diagnostics v_keys = row_count;
  delete from private.request_nonces where seen_at <= p_now - interval '10 minutes';
  get diagnostics v_nonces = row_count;
  delete from private.rate_limit_buckets where full_at <= p_now;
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
