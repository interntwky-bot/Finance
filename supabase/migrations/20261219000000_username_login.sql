-- Sign in with a username instead of an email.
-- The one account uses a real email address (needed by Supabase, and for password resets);
-- the username lives in the account's metadata. This returns the email for a username so
-- the sign-in page can pass it to Supabase. Nothing is returned for an unknown username.
create or replace function public.login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from auth.users u
  where lower(u.raw_user_meta_data ->> 'username') = lower(trim(p_username))
  limit 1;
$$;

revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;
