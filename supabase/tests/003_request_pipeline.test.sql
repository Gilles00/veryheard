-- M0.3 request pipeline: tables, functions, grants and the cleanup job (docs/contracts/data/platform-internals.md,
-- docs/contracts/data/functions.md › Request pipeline functions, D-199).
-- Time: every call in this file runs in one transaction, so now() is fixed; the limiter "waits" by moving the times
-- of a key's counted requests back, and the cleanup runs with a fixed p_now. service_worker's rights are checked in the catalog (the
-- test runner cannot set that role); its functions run here as their owner.
begin;
\ir _helpers.psql

select plan(101);

-- Temporary look-alike types cannot take over the definer functions (D-199). With search_path = '', Postgres still
-- looks type names up in the session's temporary schema first. These domains refuse every value, so an unqualified
-- type name in a function body (or in a helper it calls, such as auth.uid()) would raise here. plpgsql parses each
-- statement when it first runs, so the block reaches every branch: allowed and refused, new, replay, mismatch and
-- conflict. It runs before any of the functions is compiled in this session; the domains are dropped right after.
create temp table m0_lookalike (step text, result jsonb);
select pg_catalog.set_config('request.jwt.claims', '{"sub": "33333333-3333-4333-8333-333333333333"}', true);
create domain pg_temp.timestamptz as pg_catalog.timestamptz check (value is null);
create domain pg_temp.uuid as pg_catalog.uuid check (value is null);
create domain pg_temp.jsonb as pg_catalog.jsonb check (value is null);
create domain pg_temp.text as pg_catalog.text check (value is null);
insert into m0_lookalike select 'hit_1', to_jsonb(r) from private.rate_limit_hit('lookalike:a', 1, 60) r;
insert into m0_lookalike select 'hit_2', to_jsonb(r) from private.rate_limit_hit('lookalike:a', 1, 60) r;
insert into m0_lookalike select 'begin_1',
  to_jsonb(private.idempotency_begin('POST /v1/lookalike', '0b000000-0000-4000-8000-000000000001', repeat('c', 64)));
select private.idempotency_finish('POST /v1/lookalike', '0b000000-0000-4000-8000-000000000001', repeat('c', 64), 201, '{}');
insert into m0_lookalike select 'begin_2',
  to_jsonb(private.idempotency_begin('POST /v1/lookalike', '0b000000-0000-4000-8000-000000000001', repeat('c', 64)));
do $$
begin
  begin
    perform private.idempotency_begin('POST /v1/lookalike', '0b000000-0000-4000-8000-000000000001', repeat('d', 64));
  exception when sqlstate 'P0001' then
    insert into m0_lookalike values ('mismatch', to_jsonb(sqlerrm));
  end;
  begin
    perform private.idempotency_finish('POST /v1/lookalike', '0b000000-0000-4000-8000-000000000001', repeat('c', 64),
                                       201, '{}');
  exception when sqlstate 'P0001' then
    insert into m0_lookalike values ('conflict', to_jsonb(sqlerrm));
  end;
end
$$;
insert into m0_lookalike select 'nonce_1', to_jsonb(private.nonce_seen('lookalike-nonce-0001'));
insert into m0_lookalike select 'nonce_2', to_jsonb(private.nonce_seen('lookalike-nonce-0001'));
insert into m0_lookalike select 'cleanup_ran', to_jsonb(private.cleanup_ephemeral(now()) is not null);
drop domain pg_temp.timestamptz, pg_temp.uuid, pg_temp.jsonb, pg_temp.text;
select pg_catalog.set_config('request.jwt.claims', '', true);
select is(
  (select pg_catalog.jsonb_object_agg(step, result) from m0_lookalike),
  '{"hit_1": {"allowed": true, "retry_after_seconds": 0}, "hit_2": {"allowed": false, "retry_after_seconds": 60},
    "begin_1": null, "begin_2": {"status_code": 201, "response": {}}, "mismatch": "IDEMPOTENCY_MISMATCH",
    "conflict": "CONFLICT", "nonce_1": false, "nonce_2": true, "cleanup_ran": true}'::jsonb,
  'with temporary look-alike types in place, every branch of the pipeline functions runs on the real types'
);
select is(
  (select actor_id from private.idempotency_keys where route = 'POST /v1/lookalike'),
  '33333333-3333-4333-8333-333333333333'::uuid,
  'and finish stored the response under the caller read by private.uid()'
);

-- Tables ---------------------------------------------------------------------------------------------------------

select has_table('private'::name, 'idempotency_keys'::name, 'private.idempotency_keys exists');
select has_table('private'::name, 'rate_limit_buckets'::name, 'private.rate_limit_buckets exists');
select has_table('private'::name, 'request_nonces'::name, 'private.request_nonces exists');
select has_table('private'::name, 'cron_runs'::name, 'private.cron_runs exists');
select col_is_pk('private'::name, 'idempotency_keys'::name, array['actor_id', 'route', 'key']::name[],
  'idempotency_keys is keyed by (actor_id, route, key)');
select col_is_pk('private'::name, 'rate_limit_buckets'::name, array['key', 'hit_limit', 'window_seconds']::name[],
  'rate_limit_buckets keeps one count per key, limit and window');
select col_is_pk('private'::name, 'request_nonces'::name, array['nonce']::name[], 'request_nonces is keyed by nonce');
select col_is_pk('private'::name, 'cron_runs'::name, array['id']::name[], 'cron_runs is keyed by id');
select col_type_is('private'::name, 'rate_limit_buckets'::name, 'hits'::name, 'timestamp with time zone[]',
  'rate_limit_buckets.hits holds the times of the counted requests');
select col_not_null('private'::name, 'rate_limit_buckets'::name, 'expires_at'::name, 'rate_limit_buckets.expires_at is not null');
select is(
  (select count(*) from pg_catalog.pg_attribute
   where attrelid = 'private.idempotency_keys'::regclass
     and attname in ('request_hash', 'status_code', 'response', 'created_at') and attnotnull),
  4::bigint,
  'an idempotency key is stored only with its hash, status and response'
);

select is(
  (select count(*) from pg_catalog.pg_class
   where oid in ('private.idempotency_keys'::regclass, 'private.rate_limit_buckets'::regclass,
                 'private.request_nonces'::regclass, 'private.cron_runs'::regclass)
     and relrowsecurity and relforcerowsecurity),
  4::bigint,
  'RLS is enabled and forced on the four tables'
);
select is(
  (select count(*) from pg_catalog.pg_policies
   where schemaname = 'private' and tablename in ('idempotency_keys', 'rate_limit_buckets', 'request_nonces', 'cron_runs')),
  0::bigint,
  'the four tables have no policies (deny all)'
);
select is(
  (select pg_catalog.string_agg(r.role || ':' || t.tbl, ',' order by r.role, t.tbl)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api']) as r(role)
   cross join unnest(array['private.idempotency_keys', 'private.rate_limit_buckets', 'private.request_nonces',
                           'private.cron_runs']) as t(tbl)
   where pg_catalog.has_table_privilege(r.role, t.tbl, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
  null,
  'no role holds any privilege on the four tables'
);

-- Functions ------------------------------------------------------------------------------------------------------

select has_function('private', 'rate_limit_hit', array['text', 'integer', 'integer']::name[], 'rate_limit_hit(text, int, int) exists');
select has_function('private', 'idempotency_begin', array['text', 'uuid', 'text']::name[], 'idempotency_begin(text, uuid, text) exists');
select has_function('private', 'idempotency_finish', array['text', 'uuid', 'text', 'integer', 'jsonb']::name[],
  'idempotency_finish(text, uuid, text, int, jsonb) exists');
select has_function('private', 'nonce_seen', array['text']::name[], 'nonce_seen(text) exists');
select has_function('private', 'cleanup_ephemeral', array['timestamp with time zone']::name[], 'cleanup_ephemeral(timestamptz) exists');

select has_function('private', 'uid', '{}'::name[], 'uid() exists');
select ok(
  (select not p.prosecdef and p.proconfig @> array['search_path=""'] and p.prorettype = 'uuid'::regtype
   from pg_catalog.pg_proc p where p.oid = 'private.uid()'::regprocedure),
  'uid() returns uuid, is not security definer and sets search_path to empty'
);
select is(
  (select pg_catalog.string_agg(r.role, ',' order by r.role)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api']) as r(role)
   where pg_catalog.has_function_privilege(r.role, 'private.uid()', 'EXECUTE')),
  null,
  'no role may execute uid() (definer functions run it as its owner)'
);
select pg_catalog.set_config('request.jwt.claims', '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
select is(private.uid(), '11111111-1111-4111-8111-111111111111'::uuid, 'uid() returns the sub claim');
select pg_catalog.set_config('request.jwt.claims', '{"role": "anon"}', true);
select is(private.uid(), null::uuid, 'uid() is null without a sub claim');
select pg_catalog.set_config('request.jwt.claims', '', true);
select is(private.uid(), null::uuid, 'uid() is null without claims');

create temp table m0_pipeline_fns (fn regprocedure, name text);
insert into m0_pipeline_fns values
  ('private.rate_limit_hit(text, integer, integer)', 'rate_limit_hit'),
  ('private.idempotency_begin(text, uuid, text)', 'idempotency_begin'),
  ('private.idempotency_finish(text, uuid, text, integer, jsonb)', 'idempotency_finish'),
  ('private.nonce_seen(text)', 'nonce_seen'),
  ('private.cleanup_ephemeral(timestamptz)', 'cleanup_ephemeral');

select is(
  (select count(*) from pg_catalog.pg_proc p join m0_pipeline_fns f on f.fn = p.oid
   where p.prosecdef and p.proconfig @> array['search_path=""'] and p.proowner = 'postgres'::regrole),
  5::bigint,
  'all five are security definer, set search_path to empty and are owned by postgres'
);
select is(
  (select pg_catalog.string_agg(r.role || ':' || f.name, ',' order by r.role, f.name)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api']) as r(role)
   cross join m0_pipeline_fns f
   where pg_catalog.has_function_privilege(r.role, f.fn, 'EXECUTE')),
  'anon:rate_limit_hit,authenticated:idempotency_begin,authenticated:idempotency_finish,authenticated:rate_limit_hit,'
    || 'service_worker:cleanup_ephemeral,service_worker:nonce_seen,service_worker:rate_limit_hit',
  'execute: anon the limiter; authenticated the limiter and idempotency; service_worker the limiter, nonces and cleanup'
);

-- Tables are unreadable and unwritable by request roles ----------------------------------------------------------

select tests.as_user('11111111-1111-4111-8111-111111111111');
select throws_ok('select 1 from private.idempotency_keys', '42501', null, 'authenticated cannot read idempotency_keys');
select throws_ok('select 1 from private.rate_limit_buckets', '42501', null, 'authenticated cannot read rate_limit_buckets');
select throws_ok('select 1 from private.request_nonces', '42501', null, 'authenticated cannot read request_nonces');
select throws_ok('select 1 from private.cron_runs', '42501', null, 'authenticated cannot read cron_runs');
select throws_ok(
  $$insert into private.rate_limit_buckets (key, hit_limit, window_seconds, hits, expires_at)
    values ('x:y', 1000, 1, '{}', now())$$,
  '42501', null, 'authenticated cannot write a bucket directly'
);
select tests.as_anon();
select throws_ok('select 1 from private.rate_limit_buckets', '42501', null, 'anon cannot read rate_limit_buckets');
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64))$$,
  '42501', null, 'anon cannot run idempotency_begin'
);

-- Limiter: an exact rolling window (D-199) ------------------------------------------------------------------------
-- Each result reads allowed/retry_after_seconds (format prints booleans as t and f).

select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'hit 1 of 3 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'hit 2 of 3 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'hit 3 of 3 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/60',
  'hit 4 within the window is refused; retry when the oldest leaves the window')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'another key is counted on its own')
from private.rate_limit_hit('test_scope:b', 3, 60);

select tests.clear_auth();
select is((select pg_catalog.cardinality(hits) from private.rate_limit_buckets where key = 'test_scope:a'), 3,
  'three requests are counted; the refused one is not');
select is((select expires_at from private.rate_limit_buckets where key = 'test_scope:a'), now() + interval '60 seconds',
  'the row expires when the newest counted request leaves the window');

-- 20 seconds later nothing has left the window: still refused (a token bucket would have let one through).
update private.rate_limit_buckets
set hits = array[now() - interval '20 seconds', now() - interval '20 seconds', now() - interval '20 seconds']
where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/40',
  'after a burst, nothing more is allowed until the burst leaves the window')
from private.rate_limit_hit('test_scope:a', 3, 60);

-- Requests spread over the window: the oldest decides.
select tests.clear_auth();
update private.rate_limit_buckets
set hits = array[now() - interval '50 seconds', now() - interval '30 seconds', now() - interval '10 seconds']
where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/10',
  'three requests in the last 60 seconds: refused until the oldest is 60 seconds old')
from private.rate_limit_hit('test_scope:a', 3, 60);
select tests.clear_auth();
update private.rate_limit_buckets
set hits = array[now() - interval '60 seconds', now() - interval '30 seconds', now() - interval '10 seconds']
where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0',
  'a request exactly one window old no longer counts')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/30',
  'and the next is refused until the request of 30 seconds ago leaves')
from private.rate_limit_hit('test_scope:a', 3, 60);

-- After a long pause the key allows p_limit again, never more.
select tests.clear_auth();
update private.rate_limit_buckets
set hits = array[now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour']
where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'after a long pause hit 1 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'after a long pause hit 2 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'after a long pause hit 3 is allowed')
from private.rate_limit_hit('test_scope:a', 3, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/60',
  'after a long pause hit 4 is refused: never more than p_limit in a window')
from private.rate_limit_hit('test_scope:a', 3, 60);

-- Another limit or window on the same key keeps its own count and cannot shorten or reset this one.
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'the same key with limit 1 has its own count')
from private.rate_limit_hit('test_scope:a', 1, 60);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'the same key with a 10-second window has its own count')
from private.rate_limit_hit('test_scope:a', 3, 10);
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 'f/60',
  'and the 3-per-60-seconds limit is still refused')
from private.rate_limit_hit('test_scope:a', 3, 60);

select tests.as_anon();
select is(pg_catalog.format('%s/%s', allowed, retry_after_seconds), 't/0', 'anon may use the limiter (D-199)')
from private.rate_limit_hit('public_ip:9f86d081884c7d659a2feaa0c55ad015', 60, 60);

select tests.as_user('11111111-1111-4111-8111-111111111111');
select throws_ok($$select private.rate_limit_hit('sign_in:someone@example.com', 5, 3600)$$, 'P0001', 'VALIDATION_FAILED',
  'a key holding a raw email is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a b', 5, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a key with a space is refused');
select throws_ok($$select private.rate_limit_hit('Test:a', 5, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a scope outside a-z, 0-9 and _ is refused');
select throws_ok($$select private.rate_limit_hit('x:' || repeat('a', 199), 5, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a key over 200 characters is refused');
select throws_ok($$select private.rate_limit_hit(null, 5, 60)$$, 'P0001', 'VALIDATION_FAILED', 'a null key is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 0, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a limit of 0 is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 1001, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a limit over 1000 is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 5, 0)$$, 'P0001', 'VALIDATION_FAILED',
  'a window of 0 is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 5, 604801)$$, 'P0001', 'VALIDATION_FAILED',
  'a window over 7 days is refused');

-- Idempotency: replay, mismatch, per-caller keys, 2xx only, expiry -----------------------------------------------

select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64)), null::jsonb,
  'a new key returns null: run the command');
select ok(
  exists (
    select 1 from pg_catalog.pg_locks l
    where l.locktype = 'advisory' and l.pid = pg_catalog.pg_backend_pid() and l.granted and l.objsubid = 2
      and l.classid = pg_catalog.hashtext('private.idempotency_keys')::oid
      and l.objid = pg_catalog.hashtext(
        '11111111-1111-4111-8111-111111111111 POST /v1/test 0a000000-0000-4000-8000-000000000001')::oid
  ),
  'begin holds a lock on (caller, route, key) until the transaction ends, so a duplicate waits'
);
select lives_ok(
  $$select private.idempotency_finish('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64), 201,
                                       '{"id": "x"}')$$,
  'finish stores the 201 response'
);
select is(private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64)),
  '{"status_code": 201, "response": {"id": "x"}}'::jsonb,
  'a replay returns the stored status and response');
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('b', 64))$$,
  'P0001', 'IDEMPOTENCY_MISMATCH', 'the same key with another request hash raises IDEMPOTENCY_MISMATCH'
);
select throws_ok(
  $$select private.idempotency_finish('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64), 201,
                                       '{"id": "y"}')$$,
  'P0001', 'CONFLICT', 'a stored response is never overwritten'
);
select is(private.idempotency_begin('POST /v1/orgs/0c000000-0000-4000-8000-000000000002/test',
                                     '0a000000-0000-4000-8000-000000000001', repeat('a', 64)), null::jsonb,
  'the same key and body on another path (another organisation) is a new key, never a replay');
select throws_ok(
  $$select private.idempotency_finish('POST /v1/test', '0a000000-0000-4000-8000-000000000002', repeat('a', 64), 400,
                                       '{"code": "VALIDATION_FAILED"}')$$,
  'P0001', 'VALIDATION_FAILED', 'a non-2xx response is not stored'
);
select throws_ok(
  $$select private.idempotency_finish('POST /v1/test', '0a000000-0000-4000-8000-000000000002', repeat('a', 64), 201, null)$$,
  'P0001', 'VALIDATION_FAILED', 'a missing response is refused'
);
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000002', 'not-a-sha256')$$,
  'P0001', 'VALIDATION_FAILED', 'a request hash that is not SHA-256 hex is refused'
);
select throws_ok(
  $$select private.idempotency_begin('', '0a000000-0000-4000-8000-000000000002', repeat('a', 64))$$,
  'P0001', 'VALIDATION_FAILED', 'an empty route is refused'
);
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', null, repeat('a', 64))$$,
  'P0001', 'VALIDATION_FAILED', 'a null key is refused'
);

-- Another caller never sees A's response: same route and key are a new key for B.
select tests.as_user('22222222-2222-4222-8222-222222222222');
select is(private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64)), null::jsonb,
  'another user with the same route and key gets null, never the first user''s response');

-- Signed-in role without a sub claim.
select tests.clear_auth();
select pg_catalog.set_config('request.jwt.claims', '{"role": "authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64))$$,
  'P0001', 'NOT_AUTHENTICATED', 'begin without a sub claim raises NOT_AUTHENTICATED'
);
select throws_ok(
  $$select private.idempotency_finish('POST /v1/test', '0a000000-0000-4000-8000-000000000003', repeat('a', 64), 201, '{}')$$,
  'P0001', 'NOT_AUTHENTICATED', 'finish without a sub claim raises NOT_AUTHENTICATED'
);

select tests.clear_auth();
select is(
  (select pg_catalog.string_agg(actor_id::text || ' ' || route || ' ' || status_code, ',' order by route)
   from private.idempotency_keys where key = '0a000000-0000-4000-8000-000000000001'),
  '11111111-1111-4111-8111-111111111111 POST /v1/test 201',
  'only the finished request is stored, under the caller taken from auth.uid()'
);

-- 24 hours later the key counts as new, even with another body, and the old row is gone.
update private.idempotency_keys set created_at = now() - interval '24 hours'
where key = '0a000000-0000-4000-8000-000000000001';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('b', 64)), null::jsonb,
  'a key stored 24 hours ago counts as new');
select tests.clear_auth();
select is(
  (select count(*) from private.idempotency_keys where key = '0a000000-0000-4000-8000-000000000001'),
  0::bigint,
  'begin removed the expired key'
);

-- Nonces ---------------------------------------------------------------------------------------------------------

select tests.as_user('11111111-1111-4111-8111-111111111111');
select throws_ok($$select private.nonce_seen('nonce-0000000000000001')$$, '42501', null, 'authenticated cannot run nonce_seen');
select tests.as_anon();
select throws_ok($$select private.nonce_seen('nonce-0000000000000001')$$, '42501', null, 'anon cannot run nonce_seen');

select tests.clear_auth();
select is(private.nonce_seen('nonce-0000000000000001'), false, 'a first nonce is not seen');
select is(private.nonce_seen('nonce-0000000000000001'), true, 'the same nonce again is seen: refuse');
select is(private.nonce_seen('nonce-0000000000000002'), false, 'another nonce is not seen');
select throws_ok($$select private.nonce_seen('short')$$, 'P0001', 'VALIDATION_FAILED', 'a nonce under 16 characters is refused');
select throws_ok($$select private.nonce_seen('nonce with spaces 0001')$$, 'P0001', 'VALIDATION_FAILED',
  'a nonce with a space is refused');
select throws_ok($$select private.nonce_seen(null)$$, 'P0001', 'VALIDATION_FAILED', 'a null nonce is refused');

-- Cleanup with a fixed p_now -------------------------------------------------------------------------------------
-- Every row written above is newer than p_now, so only these fixtures can be swept.

insert into private.idempotency_keys (actor_id, route, key, request_hash, status_code, response, created_at) values
  ('11111111-1111-4111-8111-111111111111', 'POST /v1/old', '0a000000-0000-4000-8000-000000000009', repeat('a', 64), 201,
   '{}', '2026-06-01T12:00:00Z'::timestamptz - interval '24 hours'),
  ('11111111-1111-4111-8111-111111111111', 'POST /v1/kept', '0a000000-0000-4000-8000-000000000009', repeat('a', 64), 201,
   '{}', '2026-06-01T12:00:00Z'::timestamptz - interval '23 hours 59 minutes');
insert into private.request_nonces (nonce, seen_at) values
  ('old-nonce-0000000001', '2026-06-01T12:00:00Z'::timestamptz - interval '15 minutes'),
  ('kept-nonce-000000001', '2026-06-01T12:00:00Z'::timestamptz - interval '14 minutes');
insert into private.rate_limit_buckets (key, hit_limit, window_seconds, hits, expires_at) values
  ('cleanup:done', 5, 3600, array['2026-06-01T11:00:00Z'::timestamptz], '2026-06-01T12:00:00Z'),
  ('cleanup:active', 5, 60, array['2026-06-01T11:59:30Z'::timestamptz], '2026-06-01T12:00:30Z');
insert into private.cron_runs (job, started_at, finished_at, result) values
  ('old_job', '2026-06-01T12:00:00Z'::timestamptz - interval '30 days', '2026-05-02T12:00:01Z', '{}'),
  ('recent_job', '2026-06-01T12:00:00Z'::timestamptz - interval '29 days', '2026-05-03T12:00:01Z', '{}');

select tests.as_user('11111111-1111-4111-8111-111111111111');
select throws_ok($$select private.cleanup_ephemeral('2026-06-01T12:00:00Z')$$, '42501', null,
  'authenticated cannot run cleanup_ephemeral');
select tests.clear_auth();

select is(
  private.cleanup_ephemeral('2026-06-01T12:00:00Z') - 'now',
  '{"idempotency_keys": 1, "request_nonces": 1, "rate_limit_buckets": 1, "cron_runs": 1}'::jsonb,
  'the first run deletes the expired key, nonce, rate-limit row and old cron run'
);
select is(
  (select count(*) from private.idempotency_keys where route in ('POST /v1/old', 'POST /v1/kept'))
  + (select count(*) from private.request_nonces where nonce in ('old-nonce-0000000001', 'kept-nonce-000000001'))
  + (select count(*) from private.rate_limit_buckets where key in ('cleanup:done', 'cleanup:active'))
  + (select count(*) from private.cron_runs where job in ('old_job', 'recent_job')),
  4::bigint,
  'one fixture of each table is left: the ones still inside their retention'
);
select is(
  (select count(*) from private.idempotency_keys where route = 'POST /v1/kept')
  + (select count(*) from private.request_nonces where nonce = 'kept-nonce-000000001')
  + (select count(*) from private.rate_limit_buckets where key = 'cleanup:active')
  + (select count(*) from private.cron_runs where job = 'recent_job'),
  4::bigint,
  'the rows left are the ones inside their retention'
);
select is(
  private.cleanup_ephemeral('2026-06-01T12:00:00Z') - 'now',
  '{"idempotency_keys": 0, "request_nonces": 0, "rate_limit_buckets": 0, "cron_runs": 0}'::jsonb,
  'a second run with the same p_now deletes nothing'
);
select is(
  (select count(*) from private.cron_runs
   where job = 'cleanup_ephemeral' and finished_at >= started_at
     and (result ->> 'now')::timestamptz = '2026-06-01T12:00:00Z'),
  2::bigint,
  'each run is recorded in cron_runs with its result (counted by its p_now, so a real hourly run cannot interfere)'
);
select throws_ok($$select private.cleanup_ephemeral(now() + interval '1 second')$$, 'P0001', 'VALIDATION_FAILED',
  'a p_now later than now() is refused, so nothing is swept early');
select throws_ok($$select private.cleanup_ephemeral(null)$$, 'P0001', 'VALIDATION_FAILED', 'a null p_now is refused');

-- The hourly job --------------------------------------------------------------------------------------------------

select is((select schedule from cron.job where jobname = 'cleanup_ephemeral'), '17 * * * *',
  'pg_cron runs cleanup_ephemeral hourly at minute 17');
select is((select command from cron.job where jobname = 'cleanup_ephemeral'),
  'select private.cleanup_ephemeral(pg_catalog.now())', 'the job passes now() as p_now');
select ok((select active from cron.job where jobname = 'cleanup_ephemeral'), 'the job is active');
select diag('cleanup_ephemeral runs as ' || (select username from cron.job where jobname = 'cleanup_ephemeral'));

select * from finish();
rollback;
