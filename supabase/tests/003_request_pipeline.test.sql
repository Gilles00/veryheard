-- M0.3 request pipeline: tables, functions, grants and the cleanup job (docs/contracts/data/platform-internals.md,
-- docs/contracts/data/functions.md › Request pipeline functions, D-199).
-- Time: every call in this file runs in one transaction, so now() is fixed; the limiter "waits" by moving a bucket's
-- updated_at back, and the cleanup runs with a fixed p_now. service_worker's rights are checked in the catalog (the
-- test runner cannot set that role); its functions run here as their owner.
begin;
\ir _helpers.psql

select plan(87);

-- Tables ---------------------------------------------------------------------------------------------------------

select has_table('private'::name, 'idempotency_keys'::name, 'private.idempotency_keys exists');
select has_table('private'::name, 'rate_limit_buckets'::name, 'private.rate_limit_buckets exists');
select has_table('private'::name, 'request_nonces'::name, 'private.request_nonces exists');
select has_table('private'::name, 'cron_runs'::name, 'private.cron_runs exists');
select col_is_pk('private'::name, 'idempotency_keys'::name, array['actor_id', 'route', 'key']::name[],
  'idempotency_keys is keyed by (actor_id, route, key)');
select col_is_pk('private'::name, 'rate_limit_buckets'::name, array['key']::name[], 'rate_limit_buckets is keyed by key');
select col_is_pk('private'::name, 'request_nonces'::name, array['nonce']::name[], 'request_nonces is keyed by nonce');
select col_is_pk('private'::name, 'cron_runs'::name, array['id']::name[], 'cron_runs is keyed by id');
select col_not_null('private'::name, 'rate_limit_buckets'::name, 'full_at'::name, 'rate_limit_buckets.full_at is not null');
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
  $$insert into private.rate_limit_buckets (key, tokens, updated_at, full_at) values ('x:y', 100, now(), now())$$,
  '42501', null, 'authenticated cannot write a bucket directly'
);
select tests.as_anon();
select throws_ok('select 1 from private.rate_limit_buckets', '42501', null, 'anon cannot read rate_limit_buckets');
select throws_ok(
  $$select private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64))$$,
  '42501', null, 'anon cannot run idempotency_begin'
);

-- Limiter: allows N, refuses, recovers ---------------------------------------------------------------------------

select tests.as_user('11111111-1111-4111-8111-111111111111');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'hit 1 of 3 is allowed');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'hit 2 of 3 is allowed');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'hit 3 of 3 is allowed');
select ok(not private.rate_limit_hit('test_scope:a', 3, 60), 'hit 4 within the window is refused');
select ok(not private.rate_limit_hit('test_scope:a', 3, 60), 'a refused hit stays refused at the same moment');
select ok(private.rate_limit_hit('test_scope:b', 3, 60), 'another key has its own bucket');

select tests.clear_auth();
select is((select tokens from private.rate_limit_buckets where key = 'test_scope:a'), 0::numeric,
  'the empty bucket holds no tokens (refused hits take none)');
select is((select full_at from private.rate_limit_buckets where key = 'test_scope:a'), now() + interval '60 seconds',
  'the empty bucket is full again one window later');

-- 20 seconds at 3 per 60 seconds refill one token.
update private.rate_limit_buckets set updated_at = updated_at - interval '20 seconds' where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'after a third of the window one hit is allowed again');
select ok(not private.rate_limit_hit('test_scope:a', 3, 60), 'and the next is refused');

-- A long pause refills to p_limit, never beyond.
select tests.clear_auth();
update private.rate_limit_buckets set updated_at = updated_at - interval '1 hour' where key = 'test_scope:a';
select tests.as_user('11111111-1111-4111-8111-111111111111');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'after a long pause hit 1 is allowed');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'after a long pause hit 2 is allowed');
select ok(private.rate_limit_hit('test_scope:a', 3, 60), 'after a long pause hit 3 is allowed');
select ok(not private.rate_limit_hit('test_scope:a', 3, 60), 'after a long pause hit 4 is refused: the bucket holds at most p_limit');

select tests.as_anon();
select ok(private.rate_limit_hit('public_ip:9f86d081884c7d659a2feaa0c55ad015', 60, 60), 'anon may use the limiter (D-199)');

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
select throws_ok($$select private.rate_limit_hit('test_scope:a', 100001, 60)$$, 'P0001', 'VALIDATION_FAILED',
  'a limit over 100000 is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 5, 0)$$, 'P0001', 'VALIDATION_FAILED',
  'a window of 0 is refused');
select throws_ok($$select private.rate_limit_hit('test_scope:a', 5, 604801)$$, 'P0001', 'VALIDATION_FAILED',
  'a window over 7 days is refused');

-- Idempotency: replay, mismatch, per-caller keys, 2xx only, expiry -----------------------------------------------

select tests.as_user('11111111-1111-4111-8111-111111111111');
select is(private.idempotency_begin('POST /v1/test', '0a000000-0000-4000-8000-000000000001', repeat('a', 64)), null::jsonb,
  'a new key returns null: run the command');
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
select is(private.idempotency_begin('POST /v1/other', '0a000000-0000-4000-8000-000000000001', repeat('b', 64)), null::jsonb,
  'the same key on another route is a new key');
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
  ('old-nonce-0000000001', '2026-06-01T12:00:00Z'::timestamptz - interval '10 minutes'),
  ('kept-nonce-000000001', '2026-06-01T12:00:00Z'::timestamptz - interval '9 minutes');
insert into private.rate_limit_buckets (key, tokens, updated_at, full_at) values
  ('cleanup:full', 1, '2026-06-01T11:00:00Z', '2026-06-01T12:00:00Z'),
  ('cleanup:filling', 0, '2026-06-01T12:00:00Z', '2026-06-01T12:01:00Z');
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
  'the first run deletes the expired key, nonce, full bucket and old cron run'
);
select is(
  (select count(*) from private.idempotency_keys where route in ('POST /v1/old', 'POST /v1/kept'))
  + (select count(*) from private.request_nonces where nonce in ('old-nonce-0000000001', 'kept-nonce-000000001'))
  + (select count(*) from private.rate_limit_buckets where key in ('cleanup:full', 'cleanup:filling'))
  + (select count(*) from private.cron_runs where job in ('old_job', 'recent_job')),
  4::bigint,
  'one fixture of each table is left: the ones still inside their retention'
);
select is(
  (select count(*) from private.idempotency_keys where route = 'POST /v1/kept')
  + (select count(*) from private.request_nonces where nonce = 'kept-nonce-000000001')
  + (select count(*) from private.rate_limit_buckets where key = 'cleanup:filling')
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
   where job = 'cleanup_ephemeral' and finished_at >= started_at and result ->> 'now' is not null),
  2::bigint,
  'each run is recorded in cron_runs with its result'
);
select throws_ok($$select private.cleanup_ephemeral(now() + interval '1 hour')$$, 'P0001', 'VALIDATION_FAILED',
  'a p_now more than 5 minutes ahead is refused');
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
