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
