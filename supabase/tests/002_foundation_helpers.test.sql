-- private.set_updated_at() and private.forbid_mutation() as docs/contracts/data/functions.md describes them.
begin;
\ir _helpers.psql

select plan(13);

select has_function('private', 'set_updated_at', '{}'::name[], 'private.set_updated_at() exists');
select function_returns('private', 'set_updated_at', '{}'::name[], 'trigger', 'set_updated_at returns trigger');
select has_function('private', 'forbid_mutation', '{}'::name[], 'private.forbid_mutation() exists');
select function_returns('private', 'forbid_mutation', '{}'::name[], 'trigger', 'forbid_mutation returns trigger');

select is(
  (select count(*) from pg_catalog.pg_proc
   where oid in ('private.set_updated_at()'::regprocedure, 'private.forbid_mutation()'::regprocedure)
     and proconfig @> array['search_path=""']),
  2::bigint,
  'both set search_path to empty'
);
select is(
  (select count(*) from pg_catalog.pg_proc
   where oid in ('private.set_updated_at()'::regprocedure, 'private.forbid_mutation()'::regprocedure)
     and prosecdef),
  0::bigint,
  'neither is security definer'
);
select is(
  (select count(*)
   from unnest(array['anon', 'authenticated', 'service_role', 'veryheard_api', 'service_worker']) as r(role)
   cross join unnest(array['private.set_updated_at()', 'private.forbid_mutation()']) as f(fn)
   where pg_catalog.has_function_privilege(r.role, f.fn, 'EXECUTE')),
  0::bigint,
  'no role may execute them (triggers fire without execute)'
);

-- set_updated_at stamps the transaction time on every update.
create temp table m0_mutable (id int primary key, updated_at timestamptz not null);
create trigger m0_mutable_updated_at before update on m0_mutable
  for each row execute function private.set_updated_at();
insert into m0_mutable values (1, '2000-01-01T00:00:00Z');
update m0_mutable set id = id where id = 1;
select is((select updated_at from m0_mutable where id = 1), now(), 'set_updated_at sets updated_at to now() on update');

-- forbid_mutation lets inserts through and refuses update, delete and truncate.
create temp table m0_append_only (id int);
create trigger m0_append_only_rows before update or delete on m0_append_only
  for each row execute function private.forbid_mutation();
create trigger m0_append_only_truncate before truncate on m0_append_only
  for each statement execute function private.forbid_mutation();

select lives_ok($$insert into m0_append_only values (1)$$, 'an insert passes');
select throws_ok($$update m0_append_only set id = 2$$, 'P0001', 'FORBIDDEN', 'an update raises FORBIDDEN');
select throws_ok($$delete from m0_append_only$$, 'P0001', 'FORBIDDEN', 'a delete raises FORBIDDEN');
select throws_ok($$truncate m0_append_only$$, 'P0001', 'FORBIDDEN', 'a truncate raises FORBIDDEN');
select is((select pg_catalog.array_agg(id) from m0_append_only), array[1], 'the row is unchanged');

select * from finish();
rollback;
