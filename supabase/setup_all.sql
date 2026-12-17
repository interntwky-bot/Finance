-- TWKY Finance — complete database setup in ONE file.
-- Paste all of this into Supabase → SQL Editor → New query, then click Run.
-- Safe to run more than once. Generated from supabase/migrations/* + supabase/seed_2026_income.sql.

-- ════════════════════════════════════════ supabase/migrations/20261207000000_init.sql
-- TWKY Finance — initial schema
-- Run in Supabase → SQL Editor, or with `supabase db push`.
--
-- Access model: one shared workspace for the TWKY team. Any signed-in user can
-- read and write all finance data. Anonymous (not signed-in) requests get
-- nothing. Create team accounts in Supabase → Authentication → Users
-- (invite or add user) and turn OFF public sign-ups.

-- ───────────────────────── transactions ─────────────────────────
create table if not exists public.transactions (
  id            uuid primary key default gen_random_uuid(),
  type          text not null check (type in ('expense', 'income')),
  description   text not null check (char_length(description) between 1 and 200),
  amount        numeric(14, 2) not null check (amount > 0),
  category      text not null,
  date          date not null,
  status        text not null default 'paid' check (status in ('paid', 'pending')),
  notes         text,
  receipt_path  text,
  receipt_name  text,
  receipt_mime  text,
  receipt_size  integer,
  recorded_by   text not null,
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists transactions_date_idx on public.transactions (date desc);
create index if not exists transactions_status_idx on public.transactions (status);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.transactions enable row level security;

drop policy if exists "team can read transactions" on public.transactions;
create policy "team can read transactions" on public.transactions
  for select to authenticated using (true);

drop policy if exists "team can insert transactions" on public.transactions;
create policy "team can insert transactions" on public.transactions
  for insert to authenticated with check (true);

drop policy if exists "team can update transactions" on public.transactions;
create policy "team can update transactions" on public.transactions
  for update to authenticated using (true) with check (true);

drop policy if exists "team can delete transactions" on public.transactions;
create policy "team can delete transactions" on public.transactions
  for delete to authenticated using (true);

-- ───────────────────────── settings (single row) ─────────────────────────
create table if not exists public.finance_settings (
  id                  smallint primary key default 1 check (id = 1),
  monthly_budget      numeric(14, 2) not null default 450000,
  opening_balance     numeric(14, 2) not null default 1250000,
  overdue_after_days  integer not null default 14 check (overdue_after_days > 0),
  selected_plan       text check (selected_plan in ('custom', 'saas')),
  updated_at          timestamptz not null default now()
);

insert into public.finance_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists finance_settings_set_updated_at on public.finance_settings;
create trigger finance_settings_set_updated_at
  before update on public.finance_settings
  for each row execute function public.set_updated_at();

alter table public.finance_settings enable row level security;

drop policy if exists "team can read settings" on public.finance_settings;
create policy "team can read settings" on public.finance_settings
  for select to authenticated using (true);

drop policy if exists "team can update settings" on public.finance_settings;
create policy "team can update settings" on public.finance_settings
  for update to authenticated using (true) with check (true);

-- ───────────────────────── receipts storage ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts', 'receipts', false, 5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "team can read receipts" on storage.objects;
create policy "team can read receipts" on storage.objects
  for select to authenticated using (bucket_id = 'receipts');

drop policy if exists "team can upload receipts" on storage.objects;
create policy "team can upload receipts" on storage.objects
  for insert to authenticated with check (bucket_id = 'receipts');

drop policy if exists "team can update receipts" on storage.objects;
create policy "team can update receipts" on storage.objects
  for update to authenticated using (bucket_id = 'receipts');

drop policy if exists "team can delete receipts" on storage.objects;
create policy "team can delete receipts" on storage.objects
  for delete to authenticated using (bucket_id = 'receipts');

-- ───────────────────────── realtime ─────────────────────────
-- Lets every open browser see changes made by teammates.
do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then null;
end $$;

-- ════════════════════════════════════════ supabase/migrations/20261208000000_clients_scope_payments.sql
-- TWKY Finance — clients, internal/external expenses, payment details.
-- Run after 20261207000000_init.sql.

-- ───────────────────────── clients ─────────────────────────
create table if not exists public.clients (
  id               uuid primary key default gen_random_uuid(),
  name             text not null unique check (char_length(name) between 1 and 120),
  type             text not null default 'project' check (type in ('retainer', 'project', 'consultation')),
  retainer_amount  numeric(14, 2) check (retainer_amount is null or retainer_amount > 0),
  contact_name     text,
  email            text,
  phone            text,
  notes            text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at
  before update on public.clients
  for each row execute function public.set_updated_at();

alter table public.clients enable row level security;

drop policy if exists "team can read clients" on public.clients;
create policy "team can read clients" on public.clients
  for select to authenticated using (true);
drop policy if exists "team can insert clients" on public.clients;
create policy "team can insert clients" on public.clients
  for insert to authenticated with check (true);
drop policy if exists "team can update clients" on public.clients;
create policy "team can update clients" on public.clients
  for update to authenticated using (true) with check (true);
drop policy if exists "team can delete clients" on public.clients;
create policy "team can delete clients" on public.clients
  for delete to authenticated using (true);

-- ───────────────────────── transactions: new columns ─────────────────────────
alter table public.transactions
  add column if not exists client_id         uuid references public.clients (id) on delete set null,
  add column if not exists expense_scope     text,
  add column if not exists paid_date         date,
  add column if not exists payment_method    text,
  add column if not exists payment_reference text;

-- Existing expenses default to internal; income has no scope.
update public.transactions set expense_scope = 'internal' where type = 'expense' and expense_scope is null;
update public.transactions set paid_date = date where status = 'paid' and paid_date is null;

alter table public.transactions drop constraint if exists transactions_expense_scope_check;
alter table public.transactions add constraint transactions_expense_scope_check check (
  (type = 'income' and expense_scope is null)
  or (type = 'expense' and expense_scope in ('internal', 'external'))
);

alter table public.transactions drop constraint if exists transactions_external_needs_client;
alter table public.transactions add constraint transactions_external_needs_client check (
  expense_scope is distinct from 'external' or client_id is not null
);

alter table public.transactions drop constraint if exists transactions_payment_method_check;
alter table public.transactions add constraint transactions_payment_method_check check (
  payment_method is null or payment_method in ('bank_transfer', 'cash', 'cheque', 'card', 'online')
);

create index if not exists transactions_client_idx on public.transactions (client_id);

-- ───────────────────────── realtime ─────────────────────────
do $$
begin
  alter publication supabase_realtime add table public.clients;
exception when duplicate_object then null;
end $$;

-- ════════════════════════════════════════ supabase/migrations/20261217000000_realtime_settings.sql
-- Broadcast changes to settings (budget, opening balance, overdue days) so every
-- open browser updates live, like transactions and clients already do.
do $$
begin
  alter publication supabase_realtime add table public.finance_settings;
exception when duplicate_object then null;
end $$;

-- ════════════════════════════════════════ supabase/migrations/20261218000000_single_account.sql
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

-- ════════════════════════════════════════ supabase/migrations/20261219000000_username_login.sql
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

-- ════════════════════════════════════════ supabase/seed_2026_income.sql
-- GENERATED by scripts/income2026.py — TWKY 2026 clients + income records from the Google Sheet.
-- Run in Supabase → SQL Editor after ALL files in supabase/migrations.
-- Safe to re-run: existing clients/rows are skipped, and earlier imports get their client link.

insert into public.clients (name, type, retainer_amount)
values
  ('BSNK', 'retainer', 150000),
  ('PA ICT', 'retainer', 45000),
  ('AD X AA Gampaha', 'retainer', 120000),
  ('AD ECON', 'retainer', 60000),
  ('IL', 'retainer', 50000),
  ('FR', 'retainer', 50000),
  ('Geethan Devinda', 'consultation', null),
  ('Ishan Dissanayake', 'consultation', null),
  ('XTRONICS', 'project', null),
  ('ST.George', 'consultation', null),
  ('Pasindu Athukorala', 'consultation', null)
on conflict (name) do nothing;

with v(type, description, amount, category, date, status, notes, recorded_by, client_name) as (values
  ('income', 'BSNK — monthly retainer (January)', 150000, 'Retainer', '2026-01-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (February)', 150000, 'Retainer', '2026-02-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (March)', 150000, 'Retainer', '2026-03-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (April)', 150000, 'Retainer', '2026-04-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (June)', 150000, 'Retainer', '2026-06-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (July)', 150000, 'Retainer', '2026-07-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (August)', 150000, 'Retainer', '2026-08-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (September)', 150000, 'Retainer', '2026-09-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (October)', 150000, 'Retainer', '2026-10-01'::date, 'paid', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'BSNK — monthly retainer (November)', 150000, 'Retainer', '2026-11-01'::date, 'pending', null, 'Income sheet 2026', 'BSNK'),
  ('income', 'PA ICT — monthly retainer (October)', 45000, 'Retainer', '2026-10-01'::date, 'paid', null, 'Income sheet 2026', 'PA ICT'),
  ('income', 'PA ICT — monthly retainer (November)', 45000, 'Retainer', '2026-11-01'::date, 'pending', null, 'Income sheet 2026', 'PA ICT'),
  ('income', 'AD X AA Gampaha — monthly retainer (November)', 120000, 'Retainer', '2026-11-01'::date, 'pending', null, 'Income sheet 2026', 'AD X AA Gampaha'),
  ('income', 'IL — monthly retainer (August)', 50000, 'Retainer', '2026-08-01'::date, 'pending', null, 'Income sheet 2026', 'IL'),
  ('income', 'IL — monthly retainer (September)', 50000, 'Retainer', '2026-09-01'::date, 'paid', null, 'Income sheet 2026', 'IL'),
  ('income', 'IL — monthly retainer (October)', 50000, 'Retainer', '2026-10-01'::date, 'paid', null, 'Income sheet 2026', 'IL'),
  ('income', 'FR — monthly retainer (August)', 50000, 'Retainer', '2026-08-01'::date, 'paid', null, 'Income sheet 2026', 'FR'),
  ('income', 'FR — monthly retainer (September)', 50000, 'Retainer', '2026-09-01'::date, 'paid', null, 'Income sheet 2026', 'FR'),
  ('income', 'FR — monthly retainer (October)', 50000, 'Retainer', '2026-10-01'::date, 'paid', null, 'Income sheet 2026', 'FR'),
  ('income', 'Consultation — Geethan Devinda', 50000, 'Consultation', '2026-04-22'::date, 'paid', 'Sheet month: February; payment date 04/22.', 'Income sheet 2026', 'Geethan Devinda'),
  ('income', 'Consultation — Ishan Dissanayake', 40000, 'Consultation', '2026-05-28'::date, 'paid', null, 'Income sheet 2026', 'Ishan Dissanayake'),
  ('income', 'XTRONICS — Payment 01', 20000, 'Client Payment', '2026-06-23'::date, 'paid', null, 'Income sheet 2026', 'XTRONICS'),
  ('income', 'XTRONICS — Payment 02', 20000, 'Client Payment', '2026-07-06'::date, 'paid', null, 'Income sheet 2026', 'XTRONICS'),
  ('income', 'XTRONICS — Payment 03', 20000, 'Client Payment', current_date, 'pending', 'No date in the sheet — dated on import. Update when known.', 'Income sheet 2026', 'XTRONICS'),
  ('income', 'Consultation — ST.George', 80000, 'Consultation', '2026-07-31'::date, 'paid', null, 'Income sheet 2026', 'ST.George'),
  ('income', 'Consultation — Pasindu Athukorala', 40000, 'Consultation', '2026-10-01'::date, 'paid', null, 'Income sheet 2026', 'Pasindu Athukorala')
)
insert into public.transactions (type, description, amount, category, date, status, notes, recorded_by, client_id, paid_date)
select v.type, v.description, v.amount, v.category, v.date, v.status, v.notes, v.recorded_by, c.id,
       case when v.status = 'paid' then v.date end
from v join public.clients c on c.name = v.client_name
where not exists (
  select 1 from public.transactions t
  where t.description = v.description and t.amount = v.amount
    and (t.date = v.date or v.notes like 'No date in the sheet%')
);

-- Link rows imported before the clients table existed.
update public.transactions t
set client_id = c.id
from public.clients c
where t.client_id is null and t.recorded_by = 'Income sheet 2026'
  and (t.description like c.name || ' —%' or t.description like '% — ' || c.name);
