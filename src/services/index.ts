import { supabase } from "@/lib/supabase";
import { LocalStorageRepository } from "./localStorageRepository";
import type { FinanceRepository } from "./repository";
import { SupabaseRepository } from "./supabaseRepository";

export type { FinanceRepository } from "./repository";

/** Supabase when VITE_SUPABASE_* env vars are set, otherwise offline demo mode. */
export function createRepository(): FinanceRepository {
  return supabase ? new SupabaseRepository(supabase) : new LocalStorageRepository();
}
