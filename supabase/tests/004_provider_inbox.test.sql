-- M0.8 provider ingest: the veryheard_ingest login, private.provider_inbox, private.ingest_provider_event and the
-- inbox queue (docs/contracts/data/platform-internals.md › Provider ingest; functions.md › Provider ingest; D-231).
-- Roles are checked in the catalog, as in 000 and 003: the test runner cannot set veryheard_ingest, and the function
-- runs here as its owner either way (security definer). Every call runs in one transaction, so now() is fixed.
begin;
\ir _helpers.psql

select plan(51);

-- Temporary look-alike types cannot take over the definer function (D-199). With search_path = '', Postgres still
-- looks type names up in the session's temporary schema first, and code the function calls inherits that path. These
-- domains refuse every value, so an unqualified type anywhere on the path (the function, or pgmq's own functions,
-- which is why the function writes the queue table itself) would raise. The block runs before the function is
-- compiled in this session and reaches each branch: new, replay and refused; the domains are dropped right after.
create temp table m0_lookalike (step text, result jsonb);
create domain pg_temp.text as pg_catalog.text check (value is null);
create domain pg_temp.jsonb as pg_catalog.jsonb check (value is null);
create domain pg_temp.uuid as pg_catalog.uuid check (value is null);
create domain pg_temp.timestamptz as pg_catalog.timestamptz check (value is null);
create domain pg_temp.int4 as pg_catalog.int4 check (value is null);
create domain pg_temp.int8 as pg_catalog.int8 check (value is null);
create domain pg_temp.bool as pg_catalog.bool check (value is null);
insert into m0_lookalike select 'new',
  to_jsonb(private.ingest_provider_event('stripe', 'evt_lookalike', '{"id": "evt_lookalike", "n": 1}'));
insert into m0_lookalike select 'replay',
  to_jsonb(private.ingest_provider_event('stripe', 'evt_lookalike', '{"id": "evt_lookalike", "n": 1}'));
do $$
begin
  perform private.ingest_provider_event('paypal', 'evt_lookalike', '{}');
exception when sqlstate 'P0001' then
  insert into m0_lookalike values ('refused', to_jsonb(sqlerrm));
end
$$;
drop domain pg_temp.text, pg_temp.jsonb, pg_temp.uuid, pg_temp.timestamptz, pg_temp.int4, pg_temp.int8, pg_temp.bool;
select is(
  (select pg_catalog.jsonb_object_agg(step, result) from m0_lookalike),
  '{"new": true, "replay": false, "refused": "VALIDATION_FAILED"}'::jsonb,
  'with temporary look-alike types in place, every branch of ingest_provider_event runs on the real types'
);

-- The login role (D-231): it can log in and do nothing but call the one function.
select has_role('veryheard_ingest', 'role veryheard_ingest exists');
select ok((select rolcanlogin from pg_catalog.pg_roles where rolname = 'veryheard_ingest'), 'veryheard_ingest can log in');
select ok(not (select rolinherit from pg_catalog.pg_roles where rolname = 'veryheard_ingest'), 'veryheard_ingest is NOINHERIT');
select ok(
  not (select rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls
       from pg_catalog.pg_roles where rolname = 'veryheard_ingest'),
  'veryheard_ingest has no superuser, createrole, createdb, replication or bypassrls'
);
select is(
  (select count(*) from pg_catalog.pg_auth_members where member = 'veryheard_ingest'::regrole),
  0::bigint,
  'veryheard_ingest is a member of no role'
);
select is(
  (select count(*) from pg_catalog.pg_auth_members
   where roleid = 'veryheard_ingest'::regrole and member <> 'postgres'::regrole),
  0::bigint,
  'no role but its creator (postgres, admin only) is a member of veryheard_ingest'
);
select is(
  (select count(*) from pg_catalog.pg_auth_members
   where roleid = 'veryheard_ingest'::regrole and (inherit_option or set_option)),
  0::bigint,
  'no role inherits or sets veryheard_ingest'
);
select is(
  (select pg_catalog.array_agg(pg_catalog.pg_describe_object(classid, objid, objsubid) || ':' || deptype::text
                               order by pg_catalog.pg_describe_object(classid, objid, objsubid))
   from pg_catalog.pg_shdepend
   where refclassid = 'pg_catalog.pg_authid'::regclass and refobjid = 'veryheard_ingest'::regrole),
  array['function private.ingest_provider_event(text,text,jsonb):a', 'schema private:a'],
  'veryheard_ingest is named in exactly two grants (usage on private, execute on the function), in any database'
);
select is(
  (select pg_catalog.array_agg(rolname::text collate "default" order by rolname::text collate "default")
   from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_ingest', oid, 'SET')),
  array['veryheard_ingest'],
  'veryheard_ingest can set no role but itself'
);
select is(
  (select pg_catalog.array_agg(rolname::text collate "default" order by rolname::text collate "default")
   from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_ingest', oid, 'USAGE')),
  array['veryheard_ingest'],
  'veryheard_ingest uses no privileges but its own'
);
select is(
  (select count(*) from pg_catalog.pg_class where relowner = 'veryheard_ingest'::regrole)
  + (select count(*) from pg_catalog.pg_namespace where nspowner = 'veryheard_ingest'::regrole)
  + (select count(*) from pg_catalog.pg_proc where proowner = 'veryheard_ingest'::regrole),
  0::bigint,
  'veryheard_ingest owns nothing'
);
select ok(
  (select setconfig from pg_catalog.pg_db_role_setting
   where setrole = 'veryheard_ingest'::regrole and setdatabase = 0) @> array['statement_timeout=2s'],
  'veryheard_ingest statements stop after 2 seconds'
);
-- Every schema in the database: usage only on private and on the three PUBLIC reaches (information_schema,
-- pg_catalog, and public, which stays empty); create on none.
select is(
  (select pg_catalog.string_agg(n.nspname::text collate "default" || ':' || p.priv, ','
                                order by n.nspname::text collate "default", p.priv)
   from pg_catalog.pg_namespace n
   cross join unnest(array['CREATE', 'USAGE']) as p(priv)
   where n.nspname !~ '^pg_(toast|temp_|toast_temp_)'
     and pg_catalog.has_schema_privilege('veryheard_ingest', n.oid, p.priv)),
  'information_schema:USAGE,pg_catalog:USAGE,private:USAGE,public:USAGE',
  'veryheard_ingest has usage on private and PUBLIC''s schemas only, and create nowhere'
);

-- The table: RLS forced, no policies, no grants; columns and checks as in the contract.
select has_table('private', 'provider_inbox', 'private.provider_inbox exists');
select ok(
  (select relrowsecurity and relforcerowsecurity from pg_catalog.pg_class where oid = 'private.provider_inbox'::regclass),
  'provider_inbox has row level security enabled and forced'
);
select is(
  (select count(*) from pg_catalog.pg_policy where polrelid = 'private.provider_inbox'::regclass),
  0::bigint,
  'provider_inbox has no policies (deny all)'
);
select is(
  (select pg_catalog.string_agg(r.role, ',' order by r.role)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api',
                     'veryheard_ingest']) as r(role)
   where pg_catalog.has_table_privilege(r.role, 'private.provider_inbox',
                                        'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
  null,
  'no role holds any privilege on provider_inbox'
);
select is(
  (select pg_catalog.string_agg(pg_catalog.format('%s:%s:%s', column_name, data_type, is_nullable), ','
                                order by ordinal_position)
   from information_schema.columns where table_schema = 'private' and table_name = 'provider_inbox'),
  'id:uuid:NO,provider:text:NO,provider_event_id:text:NO,org_id:uuid:YES,payload:jsonb:YES,'
  'received_at:timestamp with time zone:NO,processed_at:timestamp with time zone:YES,attempts:integer:NO,error:text:YES',
  'provider_inbox has the contract''s columns, types and nullability'
);
select col_is_pk('private', 'provider_inbox', 'id', 'provider_inbox is keyed by id');
select col_is_unique('private', 'provider_inbox', array['provider', 'provider_event_id'],
                     'a provider event id is stored once per provider');
select throws_ok(
  $$insert into private.provider_inbox (provider, provider_event_id, payload) values ('paypal', 'e1', '{}')$$,
  '23514', null, 'the table refuses an unknown provider'
);
select throws_ok(
  $$insert into private.provider_inbox (provider, provider_event_id, payload, attempts) values ('stripe', 'e1', '{}', -1)$$,
  '23514', null, 'the table refuses a negative attempt count'
);
select throws_ok(
  $$insert into private.provider_inbox (provider, provider_event_id, payload, error)
    values ('stripe', 'e1', '{}', pg_catalog.repeat('x', 501))$$,
  '23514', null, 'the table refuses an error longer than 500 characters'
);

-- The function: definer, empty search path, owned by postgres, executable by veryheard_ingest alone.
select ok(
  (select prosecdef from pg_catalog.pg_proc where oid = 'private.ingest_provider_event(text, text, jsonb)'::regprocedure),
  'ingest_provider_event is security definer'
);
select is(
  (select proconfig from pg_catalog.pg_proc where oid = 'private.ingest_provider_event(text, text, jsonb)'::regprocedure),
  array['search_path=""'],
  'ingest_provider_event sets search_path to empty and nothing else'
);
select is(
  (select proowner::regrole::text from pg_catalog.pg_proc
   where oid = 'private.ingest_provider_event(text, text, jsonb)'::regprocedure),
  'postgres',
  'ingest_provider_event is owned by postgres'
);
select is(
  (select pg_catalog.string_agg(r.role, ',' order by r.role)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api',
                     'veryheard_ingest']) as r(role)
   where pg_catalog.has_function_privilege(r.role, 'private.ingest_provider_event(text, text, jsonb)', 'EXECUTE')),
  'veryheard_ingest',
  'only veryheard_ingest may execute ingest_provider_event'
);
select is(
  (select pg_catalog.string_agg(p.oid::regprocedure::text, ',' order by p.oid::regprocedure::text)
   from pg_catalog.pg_proc p
   where pg_catalog.has_function_privilege('veryheard_ingest', p.oid, 'EXECUTE')
     and p.pronamespace in ('app'::regnamespace, 'private'::regnamespace, 'audit'::regnamespace)),
  'private.ingest_provider_event(text,text,jsonb)',
  'veryheard_ingest may execute no other function in app, private or audit'
);

-- The queue: it exists, and no role but the owner reaches its tables until jobs.inbox is built.
select has_table('pgmq', 'q_inbox', 'pgmq queue inbox exists');
select is(
  (select pg_catalog.string_agg(r.role || ':' || t.tbl, ',' order by r.role, t.tbl)
   from unnest(array['public', 'anon', 'authenticated', 'service_role', 'service_worker', 'veryheard_api',
                     'veryheard_ingest', 'pg_monitor']) as r(role)
   cross join unnest(array['pgmq.q_inbox', 'pgmq.a_inbox']) as t(tbl)
   where pg_catalog.has_table_privilege(r.role, t.tbl, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
  null,
  'no request, API, ingest or monitoring role holds a privilege on the inbox queue tables'
);

-- Behaviour. The look-alike block above stored evt_lookalike once and refused its replay.
select is(
  (select pg_catalog.jsonb_build_object('payload', payload, 'received_now', received_at = pg_catalog.now(),
                                        'attempts', attempts, 'processed_at', processed_at, 'org_id', org_id,
                                        'error', error)
   from private.provider_inbox where provider = 'stripe' and provider_event_id = 'evt_lookalike'),
  '{"payload": {"id": "evt_lookalike", "n": 1}, "received_now": true, "attempts": 0, "processed_at": null,
    "org_id": null, "error": null}'::jsonb,
  'a new event is stored with its payload, received now, not yet processed'
);
select is(
  (select pg_catalog.array_agg(q.message) from pgmq.read('inbox', 30, 10) q),
  array[(select pg_catalog.jsonb_build_object('inbox_id', id, 'provider', 'stripe')
         from private.provider_inbox where provider_event_id = 'evt_lookalike')],
  'the new event put one message on queue inbox, holding only its row id and provider, and pgmq reads it'
);
select is(
  private.ingest_provider_event('stripe', 'evt_lookalike', '{"id": "evt_lookalike", "n": 2}'),
  false,
  'a replay with another body returns false'
);
select is(
  (select payload from private.provider_inbox where provider = 'stripe' and provider_event_id = 'evt_lookalike'),
  '{"id": "evt_lookalike", "n": 1}'::jsonb,
  'a replay does not overwrite the stored payload'
);
select is(
  (select count(*) from pgmq.q_inbox),
  1::bigint,
  'a replay puts nothing on the queue'
);
select is(
  private.ingest_provider_event('meta', 'evt_lookalike', '{"object": "whatsapp_business_account"}'),
  true,
  'the same event id from another provider is a new event'
);
select is(
  (select pg_catalog.array_agg(p.provider order by p.provider)
   from unnest(array['email', 'sms', 'voice']) as p(provider)
   where private.ingest_provider_event(p.provider, 'evt_routes_' || p.provider, '{}')),
  array['email', 'sms', 'voice'],
  'the email, voice and sms routes are accepted providers'
);
select is(
  private.ingest_provider_event('email', '<202612251200.1@smtp-relay.example>:hard_bounce',
                                pg_catalog.jsonb_build_object('pad', pg_catalog.repeat('x', 1048576))),
  true,
  'a 1 MiB payload and a Brevo-style message id are accepted'
);
select is(
  (select count(*) from pgmq.q_inbox q
   where q.message - 'inbox_id' - 'provider' <> '{}'::jsonb
      or not exists (select 1 from private.provider_inbox i
                     where i.id = (q.message ->> 'inbox_id')::uuid and i.provider = q.message ->> 'provider')),
  0::bigint,
  'every queued message holds only inbox_id and provider, and names a stored event'
);

-- Refused input: VALIDATION_FAILED, nothing stored.
select throws_ok($$select private.ingest_provider_event('paypal', 'e1', '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'an unknown provider is refused');
select throws_ok($$select private.ingest_provider_event(null, 'e1', '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'a null provider is refused');
select throws_ok($$select private.ingest_provider_event('stripe', null, '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'a null event id is refused');
select throws_ok($$select private.ingest_provider_event('stripe', '', '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'an empty event id is refused');
select throws_ok($$select private.ingest_provider_event('stripe', pg_catalog.repeat('e', 256), '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'an event id over 255 characters is refused');
select throws_ok($$select private.ingest_provider_event('stripe', 'evt 1', '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'an event id with a space is refused');
select throws_ok($$select private.ingest_provider_event('stripe', E'evt\n1', '{}')$$,
                 'P0001', 'VALIDATION_FAILED', 'an event id with a control character is refused');
select throws_ok($$select private.ingest_provider_event('stripe', 'e1', null)$$,
                 'P0001', 'VALIDATION_FAILED', 'a null payload is refused');
select throws_ok($$select private.ingest_provider_event('stripe', 'e1', '[]')$$,
                 'P0001', 'VALIDATION_FAILED', 'a payload that is not a JSON object is refused');
select throws_ok(
  $$select private.ingest_provider_event('stripe', 'e1', pg_catalog.jsonb_build_object('pad', pg_catalog.repeat('x', 2097152)))$$,
  'P0001', 'VALIDATION_FAILED', 'a payload over 2 MiB as text is refused'
);
select is(
  (select count(*) from private.provider_inbox where provider_event_id = 'e1'),
  0::bigint,
  'refused calls stored nothing'
);

select * from finish();
rollback;
