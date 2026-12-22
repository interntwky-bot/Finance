import { addDays, daysBetween, endOfWeek, isSameMonth, startOfWeek, today } from "@/lib/dates";
import type { Client, DisplayStatus, FinanceSettings, Transaction } from "@/types";

export function getDisplayStatus(tx: Transaction, overdueAfterDays: number, ref = today()): DisplayStatus {
  if (tx.status === "paid") return "paid";
  return daysBetween(tx.date, ref) > overdueAfterDays ? "overdue" : "pending";
}

export function isUnpaid(tx: Transaction) {
  return tx.status !== "paid";
}

export function sortByDateDesc(list: Transaction[]) {
  return [...list].sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
  );
}

export interface DashboardStats {
  balance: number;
  incomeThisMonth: number;
  expensesThisMonth: number;
  expensesLastMonth: number;
  internalThisMonth: number;
  externalThisMonth: number;
  /** Money clients still owe TWKY (unpaid income). */
  receivableAmount: number;
  receivableCount: number;
  /** Money TWKY still has to pay (unpaid expenses). */
  payableAmount: number;
  payableCount: number;
  pendingCount: number;
  overdueCount: number;
  pendingAmount: number;
  budget: number;
  budgetRemaining: number;
  budgetUsedPct: number;
}

export function computeStats(txs: Transaction[], settings: FinanceSettings, ref = today()): DashboardStats {
  let paidIncome = 0;
  let paidExpense = 0;
  let incomeThisMonth = 0;
  let expensesThisMonth = 0;
  let expensesLastMonth = 0;
  let pendingCount = 0;
  let overdueCount = 0;
  let pendingAmount = 0;
  let internalThisMonth = 0;
  let externalThisMonth = 0;
  let receivableAmount = 0;
  let receivableCount = 0;
  let payableAmount = 0;
  let payableCount = 0;

  const lastMonthRef = addDays(`${ref.slice(0, 7)}-01`, -1);

  for (const t of txs) {
    if (t.status === "paid") {
      if (t.type === "income") paidIncome += t.amount;
      else paidExpense += t.amount;
    } else {
      pendingCount++;
      pendingAmount += t.amount;
      if (t.type === "income") {
        receivableAmount += t.amount;
        receivableCount++;
      } else {
        payableAmount += t.amount;
        payableCount++;
      }
      if (getDisplayStatus(t, settings.overdueAfterDays, ref) === "overdue") overdueCount++;
    }
    if (isSameMonth(t.date, ref)) {
      if (t.type === "income") incomeThisMonth += t.amount;
      else {
        expensesThisMonth += t.amount;
        if (t.expenseScope === "external") externalThisMonth += t.amount;
        else internalThisMonth += t.amount;
      }
    } else if (t.type === "expense" && isSameMonth(t.date, lastMonthRef)) {
      expensesLastMonth += t.amount;
    }
  }

  const budget = settings.monthlyBudget;
  const budgetRemaining = budget - expensesThisMonth;
  return {
    balance: settings.openingBalance + paidIncome - paidExpense,
    incomeThisMonth,
    expensesThisMonth,
    expensesLastMonth,
    internalThisMonth,
    externalThisMonth,
    receivableAmount,
    receivableCount,
    payableAmount,
    payableCount,
    pendingCount,
    overdueCount,
    pendingAmount,
    budget,
    budgetRemaining,
    budgetUsedPct: budget > 0 ? Math.min(100, (expensesThisMonth / budget) * 100) : 0,
  };
}

export type StatusFilter = "all" | "pending" | "paid";
export type DatePreset = "all" | "this-week" | "this-month" | "last-month" | "last-90" | "custom";

export interface TransactionFilterState {
  search: string;
  status: StatusFilter;
  category: string; // "all" or category name
  datePreset: DatePreset;
  from: string;
  to: string;
  type: TypeFilter;
  /** "all", "none" (no client) or a client id */
  client: string;
}

export type TypeFilter = "all" | "income" | "expense" | "internal" | "external";

export const DEFAULT_FILTERS: TransactionFilterState = {
  search: "",
  status: "all",
  category: "all",
  datePreset: "all",
  from: "",
  to: "",
  type: "all",
  client: "all",
};

export function resolveDateRange(f: TransactionFilterState, ref = today()): [string, string] | null {
  switch (f.datePreset) {
    case "this-week":
      return [startOfWeek(ref), endOfWeek(ref)];
    case "this-month":
      return [`${ref.slice(0, 7)}-01`, `${ref.slice(0, 7)}-31`];
    case "last-month": {
      const end = addDays(`${ref.slice(0, 7)}-01`, -1);
      return [`${end.slice(0, 7)}-01`, end];
    }
    case "last-90":
      return [addDays(ref, -89), ref];
    case "custom":
      if (!f.from && !f.to) return null;
      return [f.from || "0000-01-01", f.to || "9999-12-31"];
    default:
      return null;
  }
}

export function applyFilters(txs: Transaction[], f: TransactionFilterState) {
  const q = f.search.trim().toLowerCase();
  const range = resolveDateRange(f);
  return txs.filter((t) => {
    if (f.status === "pending" && t.status === "paid") return false;
    if (f.status === "paid" && t.status !== "paid") return false;
    if (f.type === "income" && t.type !== "income") return false;
    if (f.type === "expense" && t.type !== "expense") return false;
    if (f.type === "internal" && !(t.type === "expense" && t.expenseScope !== "external")) return false;
    if (f.type === "external" && !(t.type === "expense" && t.expenseScope === "external")) return false;
    if (f.client === "none" && t.clientId) return false;
    if (f.client !== "all" && f.client !== "none" && t.clientId !== f.client) return false;
    if (f.category !== "all" && t.category !== f.category) return false;
    if (range && (t.date < range[0] || t.date > range[1])) return false;
    if (q) {
      const hay = `${t.description} ${t.category} ${t.notes ?? ""} ${t.recordedBy} ${t.amount}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface MonthPoint {
  month: string; // YYYY-MM-01
  label: string;
  income: number;
  expenses: number;
  net: number;
}

/** Income/expense totals for the last `count` months, oldest first. */
export function monthlySeries(txs: Transaction[], count: number, ref = today(), fmt: (iso: string) => string): MonthPoint[] {
  const points: MonthPoint[] = [];
  const start = `${ref.slice(0, 7)}-01`;
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    points.push({ month: `${key}-01`, label: fmt(`${key}-01`), income: 0, expenses: 0, net: 0 });
  }
  const byKey = new Map(points.map((p) => [p.month.slice(0, 7), p]));
  for (const t of txs) {
    const p = byKey.get(t.date.slice(0, 7));
    if (!p) continue;
    if (t.type === "income") p.income += t.amount;
    else p.expenses += t.amount;
  }
  for (const p of points) p.net = p.income - p.expenses;
  return points;
}

export interface CategoryTotal {
  category: string;
  total: number;
  count: number;
  share: number; // 0..1
}

export function expenseByCategory(txs: Transaction[], from?: string, to?: string): CategoryTotal[] {
  const map = new Map<string, { total: number; count: number }>();
  let sum = 0;
  for (const t of txs) {
    if (t.type !== "expense") continue;
    if (from && t.date < from) continue;
    if (to && t.date > to) continue;
    const e = map.get(t.category) ?? { total: 0, count: 0 };
    e.total += t.amount;
    e.count++;
    map.set(t.category, e);
    sum += t.amount;
  }
  return [...map.entries()]
    .map(([category, v]) => ({ category, ...v, share: sum ? v.total / sum : 0 }))
    .sort((a, b) => b.total - a.total);
}

/** Expense scope with the "no scope = internal" default applied. */
export function scopeOf(t: Transaction) {
  return t.type === "expense" ? (t.expenseScope ?? "internal") : undefined;
}

export interface ClientSummary {
  /** All income recorded for the client (paid + unpaid). */
  billed: number;
  received: number;
  outstanding: number;
  outstandingCount: number;
  overdueCount: number;
  /** External expenses spent on this client. */
  externalCosts: number;
  /** Received income minus external costs. */
  net: number;
  lastPaymentDate?: string;
  transactionCount: number;
}

export function summarizeClient(clientId: string, txs: Transaction[], overdueAfterDays: number, ref = today()): ClientSummary {
  const s: ClientSummary = {
    billed: 0,
    received: 0,
    outstanding: 0,
    outstandingCount: 0,
    overdueCount: 0,
    externalCosts: 0,
    net: 0,
    transactionCount: 0,
  };
  for (const t of txs) {
    if (t.clientId !== clientId) continue;
    s.transactionCount++;
    if (t.type === "income") {
      s.billed += t.amount;
      if (t.status === "paid") {
        s.received += t.amount;
        const d = t.paidDate ?? t.date;
        if (!s.lastPaymentDate || d > s.lastPaymentDate) s.lastPaymentDate = d;
      } else {
        s.outstanding += t.amount;
        s.outstandingCount++;
        if (getDisplayStatus(t, overdueAfterDays, ref) === "overdue") s.overdueCount++;
      }
    } else if (t.expenseScope === "external") {
      s.externalCosts += t.amount;
    }
  }
  s.net = s.received - s.externalCosts;
  return s;
}

export type MonthCell = { status: DisplayStatus; amount: number; ids: string[] } | null;

/** Retainer grid: one cell per month of `year`, combining that month's income records. */
export function retainerMonths(client: Client, txs: Transaction[], year: number, overdueAfterDays: number, ref = today()): MonthCell[] {
  const cells: MonthCell[] = Array.from({ length: 12 }, () => null);
  for (const t of txs) {
    if (t.clientId !== client.id || t.type !== "income" || t.category !== "Retainer") continue;
    if (Number(t.date.slice(0, 4)) !== year) continue;
    const m = Number(t.date.slice(5, 7)) - 1;
    const st = getDisplayStatus(t, overdueAfterDays, ref);
    const cell = cells[m] ?? { status: "paid" as DisplayStatus, amount: 0, ids: [] };
    cell.amount += t.amount;
    cell.ids.push(t.id);
    // Worst status wins: overdue > pending > paid
    const rank = { paid: 0, pending: 1, overdue: 2 } as const;
    if (rank[st] > rank[cell.status]) cell.status = st;
    cells[m] = cell;
  }
  return cells;
}

export function agingBucket(date: string, ref = today()) {
  const d = daysBetween(date, ref);
  if (d <= 0) return "Not due";
  if (d <= 30) return "1–30 days";
  if (d <= 60) return "31–60 days";
  if (d <= 90) return "61–90 days";
  return "90+ days";
}

export interface PeriodStats {
  /** Cash position at the end of the period (opening balance + everything paid up to then). */
  balance: number;
  income: number;
  received: number;
  expenses: number;
  internal: number;
  external: number;
  receivableAmount: number;
  receivableCount: number;
  payableAmount: number;
  payableCount: number;
  unpaidCount: number;
  overdueCount: number;
  budget: number;
  budgetRemaining: number;
  budgetUsedPct: number;
}

/** Totals for one period. range null = all time. */
export function computePeriodStats(
  txs: Transaction[],
  settings: FinanceSettings,
  range: { from: string; to: string } | null,
  monthCount: number,
  ref = today(),
): PeriodStats {
  const inside = (d: string) => !range || (d >= range.from && d <= range.to);
  const s: PeriodStats = {
    balance: settings.openingBalance,
    income: 0,
    received: 0,
    expenses: 0,
    internal: 0,
    external: 0,
    receivableAmount: 0,
    receivableCount: 0,
    payableAmount: 0,
    payableCount: 0,
    unpaidCount: 0,
    overdueCount: 0,
    budget: settings.monthlyBudget * monthCount,
    budgetRemaining: 0,
    budgetUsedPct: 0,
  };
  for (const t of txs) {
    const paidOn = t.paidDate ?? t.date;
    if (t.status === "paid" && (!range || paidOn <= range.to)) s.balance += t.type === "income" ? t.amount : -t.amount;
    if (t.status === "paid" && t.type === "income" && inside(paidOn)) s.received += t.amount;
    if (!inside(t.date)) continue;
    if (t.type === "income") s.income += t.amount;
    else {
      s.expenses += t.amount;
      if (t.expenseScope === "external") s.external += t.amount;
      else s.internal += t.amount;
    }
    if (t.status !== "paid") {
      s.unpaidCount++;
      if (t.type === "income") {
        s.receivableAmount += t.amount;
        s.receivableCount++;
      } else {
        s.payableAmount += t.amount;
        s.payableCount++;
      }
      if (getDisplayStatus(t, settings.overdueAfterDays, ref) === "overdue") s.overdueCount++;
    }
  }
  s.budgetRemaining = s.budget - s.expenses;
  s.budgetUsedPct = s.budget > 0 ? Math.min(100, (s.expenses / s.budget) * 100) : 0;
  return s;
}

/** Monthly income/expense points between two dates (inclusive), oldest first. */
export function seriesBetween(txs: Transaction[], from: string, to: string, fmt: (iso: string) => string): MonthPoint[] {
  const count = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  return monthlySeries(txs, Math.max(1, count), to, fmt);
}
