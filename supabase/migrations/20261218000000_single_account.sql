-- TWKY Finance has exactly one login.
-- The first person to open the site creates it; after that the database refuses
-- any further sign-ups, so everyone else must use that username and password.

-- Lets the sign-in page know whether the login has been created yet.
create or replace function public.app_has_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users);
$$;

revoke all on function public.app_has_account() from public;
grant execute on function public.app_has_account() to anon, authenticated;

-- Rejects every new account once one exists (also blocks two people racing to sign up).
create or replace function public.enforce_single_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('twky_single_account'));
  if exists (select 1 from auth.users) then
    raise exception 'TWKY Finance already has a login. Sign in with the existing username and password.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_single_account() from public, anon, authenticated;

drop trigger if exists enforce_single_account on auth.users;
create trigger enforce_single_account
  before insert on auth.users
  for each row execute function public.enforce_single_account();
