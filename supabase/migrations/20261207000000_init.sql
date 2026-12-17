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
