import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS } from "@/data/initialData";
import { today } from "@/lib/dates";
import { computeStats, sortByDateDesc, type DashboardStats } from "@/lib/finance";

function sortClients(list: Client[]) {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
import { createRepository } from "@/services";
import type { SyncStatus } from "@/services/repository";
import type { Client, ClientInput, FinanceSettings, PaymentMethod, Receipt, Transaction, TransactionInput } from "@/types";

export interface PaymentDetails {
  paidDate?: string;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
}

interface FinanceContextValue {
  transactions: Transaction[];
  clients: Client[];
  /** Lookup by id (includes archived clients). */
  clientsById: Map<string, Client>;
  addClient(input: ClientInput): Promise<Client>;
  updateClient(id: string, patch: Partial<ClientInput>): Promise<Client>;
  deleteClient(id: string): Promise<void>;
  settings: FinanceSettings;
  stats: DashboardStats;
  loading: boolean;
  /** Set when the initial load (or a background refresh) failed. */
  error: string | null;
  /** Where data lives: this browser only, or the shared Supabase database. */
  mode: "local" | "supabase";
  /** Whether changes by other users arrive live. */
  syncStatus: SyncStatus;
  refresh(): Promise<void>;
  /** Fresh URL for viewing a receipt (signed URLs expire). */
  getReceiptUrl(receipt: Receipt): Promise<string>;
  addTransaction(input: TransactionInput): Promise<Transaction>;
  updateTransaction(id: string, patch: Partial<TransactionInput>): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;
  /** Marks paid; payment date defaults to today. */
  markAsPaid(id: string, details?: PaymentDetails): Promise<void>;
  updateSettings(patch: Partial<FinanceSettings>): Promise<void>;
  resetData(): Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const repo = useRef(createRepository()).current;
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [settings, setSettings] = useState<FinanceSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [txs, cl, s] = await Promise.all([repo.listTransactions(), repo.listClients(), repo.getSettings()]);
      setTransactions(sortByDateDesc(txs));
      setClients(sortClients(cl));
      setSettings(s);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [repo]);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  // Live updates made by other users / devices / tabs.
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(repo.kind === "supabase" ? "connecting" : "offline");
  useEffect(() => repo.subscribe?.(() => void refresh(), setSyncStatus), [repo, refresh]);

  // Safety net for the shared database: realtime can miss events while a laptop
  // sleeps or the network drops, so also reload when the tab becomes visible again
  // and every minute while it is open.
  useEffect(() => {
    if (repo.kind !== "supabase") return;
    let last = Date.now();
    const reload = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5_000) return;
      last = Date.now();
      void refresh();
    };
    const timer = window.setInterval(reload, 60_000);
    document.addEventListener("visibilitychange", reload);
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", reload);
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
    };
  }, [repo, refresh]);

  const getReceiptUrl = useCallback(
    async (receipt: Receipt) => (repo.getReceiptUrl && receipt.path ? repo.getReceiptUrl(receipt.path) : receipt.url),
    [repo],
  );

  const addTransaction = useCallback(
    async (input: TransactionInput) => {
      const tx = await repo.createTransaction(input);
      setTransactions((prev) => sortByDateDesc([tx, ...prev]));
      return tx;
    },
    [repo],
  );

  const updateTransaction = useCallback(
    async (id: string, patch: Partial<TransactionInput>) => {
      const tx = await repo.updateTransaction(id, patch);
      setTransactions((prev) => sortByDateDesc(prev.map((t) => (t.id === id ? tx : t))));
      return tx;
    },
    [repo],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      await repo.deleteTransaction(id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    },
    [repo],
  );

  const markAsPaid = useCallback(
    async (id: string, details?: PaymentDetails) => {
      await updateTransaction(id, {
        status: "paid",
        paidDate: details?.paidDate || today(),
        paymentMethod: details?.paymentMethod,
        paymentReference: details?.paymentReference,
      });
    },
    [updateTransaction],
  );

  const addClient = useCallback(
    async (input: ClientInput) => {
      const c = await repo.createClient(input);
      setClients((prev) => sortClients([...prev, c]));
      return c;
    },
    [repo],
  );

  const updateClient = useCallback(
    async (id: string, patch: Partial<ClientInput>) => {
      const c = await repo.updateClient(id, patch);
      setClients((prev) => sortClients(prev.map((x) => (x.id === id ? c : x))));
      return c;
    },
    [repo],
  );

  const deleteClient = useCallback(
    async (id: string) => {
      await repo.deleteClient(id);
      setClients((prev) => prev.filter((c) => c.id !== id));
    },
    [repo],
  );

  const clientsById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const updateSettings = useCallback(
    async (patch: Partial<FinanceSettings>) => {
      const next = await repo.saveSettings({ ...settings, ...patch });
      setSettings(next);
    },
    [repo, settings],
  );

  const resetData = useCallback(async () => {
    await repo.reset();
    await refresh();
  }, [repo, refresh]);

  const stats = useMemo(() => computeStats(transactions, settings), [transactions, settings]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      transactions,
      clients,
      clientsById,
      addClient,
      updateClient,
      deleteClient,
      settings,
      stats,
      loading,
      error,
      mode: repo.kind,
      syncStatus,
      refresh,
      getReceiptUrl,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      markAsPaid,
      updateSettings,
      resetData,
    }),
    [transactions, clients, clientsById, addClient, updateClient, deleteClient, settings, stats, loading, error, repo, syncStatus, refresh, getReceiptUrl, addTransaction, updateTransaction, deleteTransaction, markAsPaid, updateSettings, resetData],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used inside <FinanceProvider>");
  return ctx;
}
