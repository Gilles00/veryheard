-- The pgTAP helpers act exactly as the API does: tests.as_user sets role authenticated and the JWT claims that
-- auth.uid() and auth.jwt() read; tests.as_anon and tests.clear_auth switch back (docs/contracts/data/tests.md).
begin;
\ir _helpers.psql

select plan(15);

select tests.as_user('00000000-0000-4000-8000-000000000001', 'aal2');
select is(current_user::text, 'authenticated', 'as_user runs as role authenticated');
select is(auth.uid(), '00000000-0000-4000-8000-000000000001'::uuid, 'auth.uid() reads sub from the claims');
select is(auth.jwt() ->> 'role', 'authenticated', 'the role claim is authenticated');
select is(auth.jwt() ->> 'aal', 'aal2', 'the aal claim is the one asked for');
select ok(auth.jwt() ->> 'session_id' is not null, 'a session_id claim is set');

select tests.as_user('00000000-0000-4000-8000-000000000002');
select is(auth.jwt() ->> 'aal', 'aal1', 'aal defaults to aal1');
select is(auth.uid(), '00000000-0000-4000-8000-000000000002'::uuid, 'a second as_user replaces the first user');

select tests.as_user('00000000-0000-4000-8000-000000000003', 'aal1', '{"email": "a@example.test", "aal": "aal2"}');
select is(auth.jwt() ->> 'email', 'a@example.test', 'extra claims are added');
select is(auth.jwt() ->> 'aal', 'aal2', 'an extra claim overrides the built-in one of the same name');

select tests.as_anon();
select is(current_user::text, 'anon', 'as_anon runs as role anon');
select is(auth.uid(), null, 'an anonymous visitor has no auth.uid()');

select tests.clear_auth();
select is(current_user, session_user, 'clear_auth returns to the session user');
select is(nullif(current_setting('request.jwt.claims', true), ''), null, 'clear_auth removes the claims');

select throws_ok(
  $$select tests.as_user('00000000-0000-4000-8000-000000000001', 'aal3')$$,
  'P0001',
  'VALIDATION_FAILED',
  'as_user refuses an aal other than aal1 or aal2'
);
select throws_ok(
  $$select tests.as_user(null)$$,
  'P0001',
  'VALIDATION_FAILED',
  'as_user refuses a null user id'
);

select * from finish();
rollback;
