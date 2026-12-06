-- Roles, schemas and default privileges of the M0.2 foundation (docs/architecture/database-ownership.md §2–§4).
-- Also spike (a), tests 2–4 (docs/architecture/decisions/stack-and-architecture.md › M0 spike results): the checks
-- use the catalog functions, which follow each grant's inherit and set options, so no role switch is needed; M0.4
-- repeats them through a real login as veryheard_api.
begin;
\ir _helpers.psql

select plan(40);

-- Spike (a) test 4: the server and the three grants as this database records them (printed for the PR).
select diag('server: ' || pg_catalog.version());
select diag(pg_catalog.format(
  'grant %s to veryheard_api: grantor %s, admin %s, inherit %s, set %s',
  r.rolname, g.rolname, a.admin_option, a.inherit_option, a.set_option
))
from pg_catalog.pg_auth_members a
join pg_catalog.pg_roles r on r.oid = a.roleid
join pg_catalog.pg_roles m on m.oid = a.member
join pg_catalog.pg_roles g on g.oid = a.grantor
where m.rolname = 'veryheard_api'
order by r.rolname;

-- The two roles and their attributes.
select has_role('veryheard_api', 'role veryheard_api exists');
select has_role('service_worker', 'role service_worker exists');
select ok((select rolcanlogin from pg_catalog.pg_roles where rolname = 'veryheard_api'), 'veryheard_api can log in');
select ok(not (select rolinherit from pg_catalog.pg_roles where rolname = 'veryheard_api'), 'veryheard_api is NOINHERIT');
select ok(
  not (select rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls
       from pg_catalog.pg_roles where rolname = 'veryheard_api'),
  'veryheard_api has no superuser, createrole, createdb, replication or bypassrls'
);
select ok(not (select rolcanlogin from pg_catalog.pg_roles where rolname = 'service_worker'), 'service_worker cannot log in');
select ok(
  not (select rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls
       from pg_catalog.pg_roles where rolname = 'service_worker'),
  'service_worker has no superuser, createrole, createdb, replication or bypassrls'
);

-- Spike (a) test 2: members of authenticated, anon and service_worker, set-only (inherit false, set true).
-- role:admin:inherit:set; rolname is a `name` (collation "C"), so it is cast to text with the default collation.
select is(
  (select pg_catalog.string_agg(
            pg_catalog.format('%s:%s:%s:%s', r.rolname::text collate "default", a.admin_option, a.inherit_option, a.set_option),
            ',' order by r.rolname::text collate "default")
   from pg_catalog.pg_auth_members a
   join pg_catalog.pg_roles r on r.oid = a.roleid
   join pg_catalog.pg_roles m on m.oid = a.member
   where m.rolname = 'veryheard_api'),
  'anon:f:f:t,authenticated:f:f:t,service_worker:f:f:t',
  'veryheard_api holds exactly three memberships, each with set and without inherit or admin'
);
select ok(pg_catalog.pg_has_role('veryheard_api', 'authenticated', 'MEMBER'), 'veryheard_api is a member of authenticated');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'authenticated', 'USAGE'), 'veryheard_api does not use authenticated''s privileges');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'anon', 'USAGE'), 'veryheard_api does not use anon''s privileges');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'service_worker', 'USAGE'), 'veryheard_api does not use service_worker''s privileges');

-- Spike (a) test 3: set role authenticated and anon allowed; service_role, postgres and authenticator not.
select ok(pg_catalog.pg_has_role('veryheard_api', 'authenticated', 'SET'), 'veryheard_api may set role authenticated');
select ok(pg_catalog.pg_has_role('veryheard_api', 'anon', 'SET'), 'veryheard_api may set role anon');
select ok(pg_catalog.pg_has_role('veryheard_api', 'service_worker', 'SET'), 'veryheard_api may set role service_worker');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'service_role', 'SET'), 'veryheard_api may not set role service_role');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'postgres', 'SET'), 'veryheard_api may not set role postgres');
select ok(not pg_catalog.pg_has_role('veryheard_api', 'authenticator', 'SET'), 'veryheard_api may not set role authenticator');

-- The full lists, so a chain of grants to any other role (SET follows chains) is caught too.
select is(
  (select pg_catalog.array_agg(rolname::text collate "default" order by rolname::text collate "default")
   from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_api', oid, 'SET')),
  array['anon', 'authenticated', 'service_worker', 'veryheard_api'],
  'veryheard_api can set role to anon, authenticated and service_worker only'
);
select is(
  (select pg_catalog.array_agg(rolname::text collate "default" order by rolname::text collate "default")
   from pg_catalog.pg_roles where pg_catalog.pg_has_role('veryheard_api', oid, 'USAGE')),
  array['veryheard_api'],
  'veryheard_api uses no privileges but its own'
);
select is(
  (select count(*) from pg_catalog.pg_auth_members where member = 'service_worker'::regrole),
  0::bigint,
  'service_worker is a member of no role'
);

select is(
  (select count(*) from pg_catalog.pg_class where relowner = 'veryheard_api'::regrole)
  + (select count(*) from pg_catalog.pg_namespace where nspowner = 'veryheard_api'::regrole)
  + (select count(*) from pg_catalog.pg_proc where proowner = 'veryheard_api'::regrole),
  0::bigint,
  'veryheard_api owns nothing'
);

-- Schemas: present, and only what a migration granted. M0.3 grants usage on private for the request pipeline
-- functions (D-199); nobody may create objects in any of the three. Lists role:schema:privilege pairs.
select has_schema('app', 'schema app exists');
select has_schema('private', 'schema private exists');
select has_schema('audit', 'schema audit exists');
select is(
  (select pg_catalog.string_agg(r.role || ':' || s.schema || ':' || p.priv, ',' order by r.role, s.schema, p.priv)
   from unnest(array['anon', 'authenticated', 'veryheard_api', 'service_worker']) as r(role)
   cross join unnest(array['app', 'private', 'audit']) as s(schema)
   cross join unnest(array['CREATE', 'USAGE']) as p(priv)
   where pg_catalog.has_schema_privilege(r.role, s.schema, p.priv)),
  'anon:private:USAGE,authenticated:private:USAGE,service_worker:private:USAGE',
  'request and API roles hold only usage on private, and nothing on app or audit'
);

-- Schema public stays empty (database-ownership §2): nothing of ours in it (extension members aside).
select is(
  (select count(*) from pg_catalog.pg_class c
   where c.relnamespace = 'public'::regnamespace
     and not exists (select 1 from pg_catalog.pg_depend d
                     where d.classid = 'pg_catalog.pg_class'::regclass and d.objid = c.oid and d.deptype = 'e'))
  + (select count(*) from pg_catalog.pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and not exists (select 1 from pg_catalog.pg_depend d
                       where d.classid = 'pg_catalog.pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')),
  0::bigint,
  'schema public holds no table, view, sequence or function'
);

-- A new table or function in these schemas reaches nobody (probes live only in this transaction).
create table public.m0_probe (id int);
select is(
  (select count(*)
   from unnest(array['anon', 'authenticated', 'service_role']) as r(role)
   where pg_catalog.has_table_privilege(r.role, 'public.m0_probe', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
  0::bigint,
  'a table that lands in public by mistake grants nothing to anon, authenticated or service_role'
);
create table app.m0_probe (id int);
create table private.m0_probe (id int);
create table audit.m0_probe (id int);
create function app.m0_probe_fn() returns int language sql as 'select 1';

select is(
  (select count(*)
   from unnest(array['anon', 'authenticated', 'veryheard_api', 'service_worker']) as r(role)
   cross join unnest(array['app.m0_probe', 'private.m0_probe', 'audit.m0_probe']) as t(tbl)
   where pg_catalog.has_table_privilege(r.role, t.tbl, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')),
  0::bigint,
  'a new table in app, private or audit grants nothing to anon, authenticated, veryheard_api or service_worker'
);
select is(
  (select count(*)
   from unnest(array['anon', 'authenticated', 'veryheard_api', 'service_worker']) as r(role)
   where pg_catalog.has_function_privilege(r.role, 'app.m0_probe_fn()', 'EXECUTE')),
  0::bigint,
  'a new function is executable by nobody until a migration grants it'
);

-- Work item test: without set role, veryheard_api cannot select or insert even where authenticated and anon can.
grant select, insert on app.m0_probe, private.m0_probe, audit.m0_probe to authenticated, anon;
select ok(pg_catalog.has_table_privilege('authenticated', 'app.m0_probe', 'SELECT'), 'the probe grant reached authenticated');
select is(
  (select count(*)
   from unnest(array['app.m0_probe', 'private.m0_probe', 'audit.m0_probe']) as t(tbl)
   where pg_catalog.has_table_privilege('veryheard_api', t.tbl, 'SELECT')),
  0::bigint,
  'veryheard_api cannot select in app, private or audit without set role'
);
select is(
  (select count(*)
   from unnest(array['app.m0_probe', 'private.m0_probe', 'audit.m0_probe']) as t(tbl)
   where pg_catalog.has_table_privilege('veryheard_api', t.tbl, 'INSERT')),
  0::bigint,
  'veryheard_api cannot insert in app, private or audit without set role'
);

-- Extensions from the roadmap (M0.2); pg_net waits for M1.2b (D-197).
select has_extension('pgcrypto', 'pgcrypto is installed');
select has_extension('pg_trgm', 'pg_trgm is installed');
select has_extension('vector', 'vector is installed');
select has_extension('pgmq', 'pgmq is installed');
select has_extension('pg_cron', 'pg_cron is installed');
select hasnt_extension('pg_net', 'pg_net is not installed until M1.2b decides how request roles are kept from it (D-197)');

-- HTTP calls, scheduled jobs and queues are for the database's own jobs, never for request roles.
-- Lists role:schema pairs, so a failure names them.
select is(
  (select pg_catalog.string_agg(r.role || ':' || s.schema, ',' order by r.role, s.schema)
   from unnest(array['anon', 'authenticated']) as r(role)
   cross join unnest(array['net', 'cron', 'pgmq']) as s(schema)
   where pg_catalog.to_regnamespace(s.schema) is not null
     and pg_catalog.has_schema_privilege(r.role, s.schema, 'USAGE')),
  null,
  'anon and authenticated have no usage on the net, cron or pgmq schemas'
);
select diag(pg_catalog.format('%s.%s executable by %s (security definer: %s)', n.nspname, p.proname, r.role, p.prosecdef))
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
cross join unnest(array['anon', 'authenticated']) as r(role)
where n.nspname in ('net', 'cron', 'pgmq')
  and pg_catalog.has_schema_privilege(r.role, n.oid, 'USAGE')
  and pg_catalog.has_function_privilege(r.role, p.oid, 'EXECUTE')
order by 1;

select * from finish();
rollback;
