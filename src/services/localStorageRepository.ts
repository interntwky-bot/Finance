import { buildInitialClients, buildInitialTransactions, DEFAULT_SETTINGS } from "@/data/initialData";
import { CLIENTS_2026 } from "@/data/income2026";
import { uid } from "@/lib/utils";
import type { Client, ClientInput, FinanceSettings, Transaction, TransactionInput } from "@/types";
import type { FinanceRepository, SyncStatus } from "./repository";

const TX_KEY = "twky.finance.transactions.v3";
const CLIENTS_KEY = "twky.finance.clients.v1";
const SETTINGS_KEY = "twky.finance.settings.v2";
const LEGACY_TX_KEY = "twky.finance.transactions.v2";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Most likely quota exceeded because of large receipt files.
    throw new Error("Could not save to browser storage. The receipt file may be too large — try a smaller file.", {
      cause: err,
    });
  }
}

/** Brings v2 data (before clients/scope/payment details) forward without losing edits. */
function migrateLegacy(legacy: Transaction[]): Transaction[] {
  const byPrefix = CLIENTS_2026.map((c) => ({ id: c.id, name: c.name }));
  return legacy.map((t) => {
    const match = byPrefix.find((c) => t.description.startsWith(`${c.name} —`) || t.description.endsWith(`— ${c.name}`));
    return {
      ...t,
      clientId: t.clientId ?? match?.id,
      expenseScope: t.type === "expense" ? (t.expenseScope ?? "internal") : undefined,
      paidDate: t.status === "paid" ? (t.paidDate ?? t.date) : undefined,
    };
  });
}

export class LocalStorageRepository implements FinanceRepository {
  readonly kind = "local" as const;
  private cache: Transaction[] | null = null;
  private clientCache: Client[] | null = null;

  private load(): Transaction[] {
    if (this.cache) return this.cache;
    const stored = read<Transaction[]>(TX_KEY);
    if (stored && Array.isArray(stored)) {
      this.cache = stored;
    } else {
      const legacy = read<Transaction[]>(LEGACY_TX_KEY);
      this.cache = legacy && Array.isArray(legacy) ? migrateLegacy(legacy) : buildInitialTransactions();
      write(TX_KEY, this.cache);
    }
    return this.cache;
  }

  private loadClients(): Client[] {
    if (this.clientCache) return this.clientCache;
    const stored = read<Client[]>(CLIENTS_KEY);
    this.clientCache = stored && Array.isArray(stored) ? stored : buildInitialClients();
    if (!stored) write(CLIENTS_KEY, this.clientCache);
    return this.clientCache;
  }

  private commit(next: Transaction[]) {
    write(TX_KEY, next); // throws before cache is updated if storage fails
    this.cache = next;
  }

  private commitClients(next: Client[]) {
    write(CLIENTS_KEY, next);
    this.clientCache = next;
  }

  async listTransactions() {
    return [...this.load()];
  }

  async createTransaction(input: TransactionInput) {
    const now = new Date().toISOString();
    const tx: Transaction = { ...input, id: uid(), createdAt: now, updatedAt: now };
    this.commit([tx, ...this.load()]);
    return tx;
  }

  async updateTransaction(id: string, patch: Partial<TransactionInput>) {
    const all = this.load();
    const existing = all.find((t) => t.id === id);
    if (!existing) throw new Error("Transaction not found");
    const updated: Transaction = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
    this.commit(all.map((t) => (t.id === id ? updated : t)));
    return updated;
  }

  async deleteTransaction(id: string) {
    this.commit(this.load().filter((t) => t.id !== id));
  }

  async listClients() {
    return [...this.loadClients()];
  }

  async createClient(input: ClientInput) {
    const all = this.loadClients();
    if (all.some((c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error(`A client named “${input.name}” already exists.`);
    }
    const now = new Date().toISOString();
    const client: Client = { ...input, id: uid(), createdAt: now, updatedAt: now };
    this.commitClients([...all, client]);
    return client;
  }

  async updateClient(id: string, patch: Partial<ClientInput>) {
    const all = this.loadClients();
    const existing = all.find((c) => c.id === id);
    if (!existing) throw new Error("Client not found");
    if (patch.name && all.some((c) => c.id !== id && c.name.trim().toLowerCase() === patch.name!.trim().toLowerCase())) {
      throw new Error(`A client named “${patch.name}” already exists.`);
    }
    const updated: Client = { ...existing, ...patch, id, updatedAt: new Date().toISOString() };
    this.commitClients(all.map((c) => (c.id === id ? updated : c)));
    return updated;
  }

  async deleteClient(id: string) {
    if (this.load().some((t) => t.clientId === id)) {
      throw new Error("This client has transactions. Archive it instead of deleting.");
    }
    this.commitClients(this.loadClients().filter((c) => c.id !== id));
  }

  async getSettings() {
    return { ...DEFAULT_SETTINGS, ...(read<FinanceSettings>(SETTINGS_KEY) ?? {}) };
  }

  async saveSettings(settings: FinanceSettings) {
    write(SETTINGS_KEY, settings);
    return settings;
  }

  async reset() {
    this.cache = null;
    this.clientCache = null;
    for (const key of [TX_KEY, CLIENTS_KEY, SETTINGS_KEY, LEGACY_TX_KEY]) localStorage.removeItem(key);
    this.load();
    this.loadClients();
  }

  /** Offline mode can only sync between tabs of this same browser. */
  subscribe(onChange: () => void, onStatus?: (s: SyncStatus) => void) {
    onStatus?.("offline");
    const keys = new Set([TX_KEY, CLIENTS_KEY, SETTINGS_KEY]);
    const handler = (e: StorageEvent) => {
      if (e.key === null || keys.has(e.key)) onChange();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }
}
