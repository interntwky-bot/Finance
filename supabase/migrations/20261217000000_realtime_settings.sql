-- Broadcast changes to settings (budget, opening balance, overdue days) so every
-- open browser updates live, like transactions and clients already do.
do $$
begin
  alter publication supabase_realtime add table public.finance_settings;
exception when duplicate_object then null;
end $$;
