import type { SupabaseClient } from "@supabase/supabase-js";
import { buildInitialClients, buildInitialTransactions, DEFAULT_SETTINGS } from "@/data/initialData";
import { RECEIPTS_BUCKET } from "@/lib/supabase";
import { uid } from "@/lib/utils";
import type { Client, ClientInput, FinanceSettings, Receipt, Transaction, TransactionInput } from "@/types";
import type { FinanceRepository, SyncStatus } from "./repository";

/** Row shape of public.transactions */
interface TxRow {
  id: string;
  type: Transaction["type"];
  description: string;
  amount: number | string;
  category: string;
  date: string;
  status: Transaction["status"];
  notes: string | null;
  receipt_path: string | null;
  receipt_name: string | null;
  receipt_mime: string | null;
  receipt_size: number | null;
  recorded_by: string;
  client_id: string | null;
  expense_scope: Transaction["expenseScope"] | null;
  paid_date: string | null;
  payment_method: Transaction["paymentMethod"] | null;
  payment_reference: string | null;
  created_at: string;
  updated_at: string;
}

interface ClientRow {
  id: string;
  name: string;
  type: Client["type"];
  retainer_amount: number | string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

const CLIENT_COLUMNS = "id,name,type,retainer_amount,contact_name,email,phone,notes,active,created_at,updated_at";

function toClient(r: ClientRow): Client {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    retainerAmount: r.retainer_amount == null ? undefined : Number(r.retainer_amount),
    contactName: r.contact_name ?? undefined,
    email: r.email ?? undefined,
    phone: r.phone ?? undefined,
    notes: r.notes ?? undefined,
    active: r.active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function clientRow(c: Partial<ClientInput>) {
  const row: Record<string, unknown> = {};
  if (c.name !== undefined) row.name = c.name;
  if (c.type !== undefined) row.type = c.type;
  if ("retainerAmount" in c) row.retainer_amount = c.retainerAmount ?? null;
  if ("contactName" in c) row.contact_name = c.contactName || null;
  if ("email" in c) row.email = c.email || null;
  if ("phone" in c) row.phone = c.phone || null;
  if ("notes" in c) row.notes = c.notes || null;
  if (c.active !== undefined) row.active = c.active;
  return row;
}

/** Transaction fields → column values (only keys present in the patch). */
function txRow(p: Partial<TransactionInput>) {
  const row: Record<string, unknown> = {};
  if (p.type !== undefined) row.type = p.type;
  if (p.description !== undefined) row.description = p.description;
  if (p.amount !== undefined) row.amount = p.amount;
  if (p.category !== undefined) row.category = p.category;
  if (p.date !== undefined) row.date = p.date;
  if (p.status !== undefined) row.status = p.status;
  if ("notes" in p) row.notes = p.notes ?? null;
  if (p.recordedBy !== undefined) row.recorded_by = p.recordedBy;
  if ("clientId" in p) row.client_id = p.clientId ?? null;
  if ("expenseScope" in p) row.expense_scope = p.expenseScope ?? null;
  if ("paidDate" in p) row.paid_date = p.paidDate ?? null;
  if ("paymentMethod" in p) row.payment_method = p.paymentMethod ?? null;
  if ("paymentReference" in p) row.payment_reference = p.paymentReference || null;
  return row;
}

interface SettingsRow {
  monthly_budget: number | string;
  opening_balance: number | string;
  overdue_after_days: number;
  selected_plan: FinanceSettings["selectedPlan"] | null;
}

const TX_COLUMNS =
  "id,type,description,amount,category,date,status,notes,receipt_path,receipt_name,receipt_mime,receipt_size,recorded_by,client_id,expense_scope,paid_date,payment_method,payment_reference,created_at,updated_at";
const SIGNED_URL_TTL = 60 * 60; // 1 hour

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message ?? "unknown error"}`);
}

function safeFileName(name: string) {
  const cleaned = name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_");
  return cleaned.slice(-80) || "receipt";
}

async function dataUrlToBlob(url: string) {
  const res = await fetch(url);
  return res.blob();
}

export class SupabaseRepository implements FinanceRepository {
  readonly kind = "supabase" as const;

  constructor(private readonly db: SupabaseClient) {}

  // ───────────── mapping ─────────────

  private toTransaction(row: TxRow, signedUrl?: string): Transaction {
    const receipt: Receipt | undefined = row.receipt_path
      ? {
          name: row.receipt_name ?? "receipt",
          mimeType: row.receipt_mime ?? "application/octet-stream",
          size: row.receipt_size ?? 0,
          path: row.receipt_path,
          url: signedUrl ?? "",
        }
      : undefined;
    return {
      id: row.id,
      type: row.type,
      description: row.description,
      amount: Number(row.amount),
      category: row.category,
      date: row.date,
      status: row.status,
      notes: row.notes ?? undefined,
      receipt,
      clientId: row.client_id ?? undefined,
      expenseScope: row.expense_scope ?? undefined,
      paidDate: row.paid_date ?? undefined,
      paymentMethod: row.payment_method ?? undefined,
      paymentReference: row.payment_reference ?? undefined,
      recordedBy: row.recorded_by,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async signedUrls(paths: string[]) {
    const map = new Map<string, string>();
    if (!paths.length) return map;
    const { data, error } = await this.db.storage.from(RECEIPTS_BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
    if (error) {
      console.warn("Could not sign receipt URLs", error);
      return map;
    }
    for (const item of data ?? []) if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
    return map;
  }

  private async hydrate(rows: TxRow[]) {
    const urls = await this.signedUrls(rows.map((r) => r.receipt_path).filter((p): p is string => !!p));
    return rows.map((r) => this.toTransaction(r, r.receipt_path ? urls.get(r.receipt_path) : undefined));
  }

  /**
   * Uploads a new receipt (one that only has a data URL) and returns the
   * column values to store. `undefined` receipt clears the columns.
   */
  private async receiptColumns(txId: string, receipt: Receipt | undefined) {
    if (!receipt) return { receipt_path: null, receipt_name: null, receipt_mime: null, receipt_size: null };
    let path = receipt.path;
    if (!path) {
      path = `${txId}/${uid()}-${safeFileName(receipt.name)}`;
      const blob = await dataUrlToBlob(receipt.url);
      const { error } = await this.db.storage
        .from(RECEIPTS_BUCKET)
        .upload(path, blob, { contentType: receipt.mimeType, upsert: false });
      if (error) fail("Receipt upload failed", error);
    }
    return { receipt_path: path, receipt_name: receipt.name, receipt_mime: receipt.mimeType, receipt_size: receipt.size };
  }

  private async removeObjects(paths: (string | null | undefined)[]) {
    const list = paths.filter((p): p is string => !!p);
    if (!list.length) return;
    const { error } = await this.db.storage.from(RECEIPTS_BUCKET).remove(list);
    if (error) console.warn("Could not delete old receipt file", error);
  }

  // ───────────── transactions ─────────────

  async listTransactions() {
    const { data, error } = await this.db
      .from("transactions")
      .select(TX_COLUMNS)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) fail("Could not load transactions", error);
    return this.hydrate((data ?? []) as TxRow[]);
  }

  async createTransaction(input: TransactionInput) {
    const id = crypto.randomUUID();
    const receiptCols = await this.receiptColumns(id, input.receipt);
    const { data, error } = await this.db
      .from("transactions")
      .insert({ id, ...txRow({ ...input, notes: input.notes }), ...receiptCols })
      .select(TX_COLUMNS)
      .single();
    if (error) {
      await this.removeObjects([receiptCols.receipt_path]);
      fail("Could not save transaction", error);
    }
    return (await this.hydrate([data as TxRow]))[0]!;
  }

  async updateTransaction(id: string, patch: Partial<TransactionInput>) {
    const row = txRow(patch);

    let oldPath: string | null = null;
    const touchesReceipt = "receipt" in patch;
    if (touchesReceipt) {
      const { data: current, error } = await this.db.from("transactions").select("receipt_path").eq("id", id).single();
      if (error) fail("Could not load transaction", error);
      oldPath = (current as { receipt_path: string | null }).receipt_path;
      Object.assign(row, await this.receiptColumns(id, patch.receipt));
    }

    const { data, error } = await this.db.from("transactions").update(row).eq("id", id).select(TX_COLUMNS).single();
    if (error) {
      if (touchesReceipt && row.receipt_path !== oldPath) await this.removeObjects([row.receipt_path as string | null]);
      fail("Could not update transaction", error);
    }
    if (touchesReceipt && oldPath && oldPath !== row.receipt_path) await this.removeObjects([oldPath]);
    return (await this.hydrate([data as TxRow]))[0]!;
  }

  async deleteTransaction(id: string) {
    const { data, error } = await this.db.from("transactions").delete().eq("id", id).select("receipt_path");
    if (error) fail("Could not delete transaction", error);
    if (!data?.length) throw new Error("Transaction not found — it may already have been deleted.");
    await this.removeObjects(data.map((r) => (r as { receipt_path: string | null }).receipt_path));
  }

  // ───────────── clients ─────────────

  async listClients() {
    const { data, error } = await this.db.from("clients").select(CLIENT_COLUMNS).order("name");
    if (error) fail("Could not load clients", error);
    return ((data ?? []) as ClientRow[]).map(toClient);
  }

  async createClient(input: ClientInput) {
    const { data, error } = await this.db.from("clients").insert(clientRow(input)).select(CLIENT_COLUMNS).single();
    if (error?.code === "23505") throw new Error(`A client named “${input.name}” already exists.`);
    if (error) fail("Could not save client", error);
    return toClient(data as ClientRow);
  }

  async updateClient(id: string, patch: Partial<ClientInput>) {
    const { data, error } = await this.db.from("clients").update(clientRow(patch)).eq("id", id).select(CLIENT_COLUMNS).single();
    if (error?.code === "23505") throw new Error(`A client named “${patch.name}” already exists.`);
    if (error) fail("Could not update client", error);
    return toClient(data as ClientRow);
  }

  async deleteClient(id: string) {
    const { count, error: countError } = await this.db
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("client_id", id);
    if (countError) fail("Could not check client transactions", countError);
    if (count) throw new Error("This client has transactions. Archive it instead of deleting.");
    const { error } = await this.db.from("clients").delete().eq("id", id);
    if (error) fail("Could not delete client", error);
  }

  // ───────────── settings ─────────────

  async getSettings(): Promise<FinanceSettings> {
    const { data, error } = await this.db
      .from("finance_settings")
      .select("monthly_budget,opening_balance,overdue_after_days,selected_plan")
      .eq("id", 1)
      .maybeSingle();
    if (error) fail("Could not load settings", error);
    if (!data) return DEFAULT_SETTINGS;
    const row = data as SettingsRow;
    return {
      monthlyBudget: Number(row.monthly_budget),
      openingBalance: Number(row.opening_balance),
      overdueAfterDays: row.overdue_after_days,
      selectedPlan: row.selected_plan ?? undefined,
    };
  }

  async saveSettings(settings: FinanceSettings) {
    const { error } = await this.db
      .from("finance_settings")
      .update({
        monthly_budget: settings.monthlyBudget,
        opening_balance: settings.openingBalance,
        overdue_after_days: settings.overdueAfterDays,
        selected_plan: settings.selectedPlan ?? null,
      })
      .eq("id", 1);
    if (error) fail("Could not save settings", error);
    return settings;
  }

  async reset() {
    const { count, error: countError } = await this.db.from("transactions").select("id", { count: "exact", head: true });
    if (countError) fail("Could not check existing data", countError);
    if (count && count > 0) throw new Error("The 2026 income records can only be imported into an empty workspace.");

    // Clients first (skip names that already exist), then map seed ids → database ids.
    const seedClients = buildInitialClients();
    const { error: clientError } = await this.db
      .from("clients")
      .upsert(
        seedClients.map((c) => clientRow(c)),
        { onConflict: "name", ignoreDuplicates: true },
      );
    if (clientError) fail("Could not import clients", clientError);
    const dbClients = await this.listClients();
    const idBySeed = new Map(seedClients.map((c) => [c.id, dbClients.find((d) => d.name === c.name)?.id]));

    const rows = buildInitialTransactions().map((t) => txRow({ ...t, clientId: t.clientId ? idBySeed.get(t.clientId) : undefined }));
    const { error } = await this.db.from("transactions").insert(rows);
    if (error) fail("Could not import the 2026 income records", error);
  }

  async getReceiptUrl(path: string) {
    const { data, error } = await this.db.storage.from(RECEIPTS_BUCKET).createSignedUrl(path, SIGNED_URL_TTL);
    if (error || !data) fail("Could not open receipt", error);
    return data.signedUrl;
  }

  subscribe(onChange: () => void, onStatus?: (s: SyncStatus) => void) {
    let timer: number | undefined;
    const debounced = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onChange, 400);
    };
    let wasDown = false;
    onStatus?.("connecting");
    const channel = this.db
      .channel("finance-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, debounced)
      .on("postgres_changes", { event: "*", schema: "public", table: "finance_settings" }, debounced)
      .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, debounced)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          onStatus?.("live");
          // Changes made while we were disconnected were not delivered: reload once.
          if (wasDown) debounced();
          wasDown = false;
        } else {
          // CHANNEL_ERROR / TIMED_OUT / CLOSED — supabase-js retries on its own.
          wasDown = true;
          onStatus?.("connecting");
        }
      });
    return () => {
      window.clearTimeout(timer);
      void this.db.removeChannel(channel);
    };
  }
}
