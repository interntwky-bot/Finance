import type { Client, ClientInput, FinanceSettings, Transaction, TransactionInput } from "@/types";

/**
 * Persistence boundary. The UI only talks to this interface, so swapping
 * localStorage for a real API (Supabase, Firebase, REST, etc.) means writing
 * one new class that implements it and changing `createRepository()`.
 */
/** "live" = receiving changes from others; "connecting" = (re)connecting; "offline" = this browser only. */
export type SyncStatus = "live" | "connecting" | "offline";

export interface FinanceRepository {
  /** "local" = this browser only; "supabase" = shared team database. */
  readonly kind: "local" | "supabase";
  listTransactions(): Promise<Transaction[]>;
  createTransaction(input: TransactionInput): Promise<Transaction>;
  updateTransaction(id: string, patch: Partial<TransactionInput>): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;
  listClients(): Promise<Client[]>;
  createClient(input: ClientInput): Promise<Client>;
  updateClient(id: string, patch: Partial<ClientInput>): Promise<Client>;
  /** Linked transactions keep their data but lose the client link. */
  deleteClient(id: string): Promise<void>;
  getSettings(): Promise<FinanceSettings>;
  saveSettings(settings: FinanceSettings): Promise<FinanceSettings>;
  /**
   * Local: wipes everything and restores the 2026 income records from the sheet.
   * Supabase: imports those records (only offered while the table is empty).
   */
  reset(): Promise<void>;
  /**
   * Calls `onChange` when data is changed elsewhere (another user, device or tab),
   * and `onStatus` when the live connection goes up or down. Returns an unsubscribe fn.
   */
  subscribe?(onChange: () => void, onStatus?: (s: SyncStatus) => void): () => void;
  /** Returns a fresh viewable URL for a stored receipt file. */
  getReceiptUrl?(path: string): Promise<string>;
}
