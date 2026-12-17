import { addMonths, endOfMonth, formatDate, formatMonth, startOfMonth, today } from "@/lib/dates";
import { getDisplayStatus, summarizeClient, type ClientSummary } from "@/lib/finance";
import type { Client, Transaction } from "@/types";

export type PeriodPreset = "this-month" | "last-month" | "this-quarter" | "this-year" | "last-year" | "all" | "custom";

export const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "this-quarter", label: "This quarter" },
  { value: "this-year", label: "This year" },
  { value: "last-year", label: "Last year" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
];

export interface Period {
  from: string;
  to: string;
  label: string;
}

/** Resolves a preset to an inclusive date range. "all" spans the given transactions. */
export function resolvePeriod(preset: PeriodPreset, custom: { from?: string; to?: string }, txs: Transaction[], ref = today()): Period {
  const year = ref.slice(0, 4);
  switch (preset) {
    case "this-month":
      return { from: startOfMonth(ref), to: endOfMonth(ref), label: "This month" };
    case "last-month": {
      const s = addMonths(startOfMonth(ref), -1);
      return { from: s, to: endOfMonth(s), label: "Last month" };
    }
    case "this-quarter": {
      const q = Math.floor((Number(ref.slice(5, 7)) - 1) / 3);
      const from = `${year}-${String(q * 3 + 1).padStart(2, "0")}-01`;
      return { from, to: endOfMonth(addMonths(from, 2)), label: `Q${q + 1} ${year}` };
    }
    case "this-year":
      return { from: `${year}-01-01`, to: `${year}-12-31`, label: year };
    case "last-year": {
      const y = String(Number(year) - 1);
      return { from: `${y}-01-01`, to: `${y}-12-31`, label: y };
    }
    case "custom": {
      const from = custom.from || "0000-01-01";
      const to = custom.to || "9999-12-31";
      const label =
        custom.from && custom.to
          ? `${formatDate(custom.from)} – ${formatDate(custom.to)}`
          : custom.from
            ? `From ${formatDate(custom.from)}`
            : custom.to
              ? `Until ${formatDate(custom.to)}`
              : "All time";
      return { from, to, label };
    }
    default: {
      const dates = txs.map((t) => t.date).sort();
      return { from: dates[0] ?? startOfMonth(ref), to: dates[dates.length - 1] ?? ref, label: "All time" };
    }
  }
}

export function inPeriod(txs: Transaction[], p: Period) {
  return txs.filter((t) => t.date >= p.from && t.date <= p.to);
}

export interface ClientReportRow extends ClientSummary {
  client: Client;
  /** Share of billed income already received (0..1), or null when nothing was billed. */
  collectionRate: number | null;
}

/** One row per client with activity in the given (already period-filtered) transactions. */
export function clientReportRows(clients: Client[], txs: Transaction[], overdueAfterDays: number): ClientReportRow[] {
  return clients
    .map((client) => {
      const s = summarizeClient(client.id, txs, overdueAfterDays);
      return { ...s, client, collectionRate: s.billed ? s.received / s.billed : null };
    })
    .filter((r) => r.transactionCount > 0)
    .sort((a, b) => b.billed - a.billed || a.client.name.localeCompare(b.client.name));
}

export function totalRows(rows: ClientSummary[]) {
  const t = { billed: 0, received: 0, outstanding: 0, outstandingCount: 0, overdueCount: 0, externalCosts: 0, net: 0, transactionCount: 0 };
  for (const r of rows) {
    t.billed += r.billed;
    t.received += r.received;
    t.outstanding += r.outstanding;
    t.outstandingCount += r.outstandingCount;
    t.overdueCount += r.overdueCount;
    t.externalCosts += r.externalCosts;
    t.net += r.net;
    t.transactionCount += r.transactionCount;
  }
  return t;
}

export interface ClientMonthPoint {
  month: string;
  label: string;
  received: number;
  outstanding: number;
  costs: number;
}

/** Monthly received / still-unpaid / external costs for one client, at most the last 24 months of the period. */
export function clientMonthlySeries(clientId: string, txs: Transaction[], p: Period): ClientMonthPoint[] {
  const points: ClientMonthPoint[] = [];
  let m = startOfMonth(p.from);
  const last = startOfMonth(p.to);
  while (m <= last) {
    points.push({ month: m, label: formatMonth(m), received: 0, outstanding: 0, costs: 0 });
    m = addMonths(m, 1);
  }
  const trimmed = points.slice(-24);
  const multiYear = trimmed.length > 0 && trimmed[0]!.month.slice(0, 4) !== trimmed[trimmed.length - 1]!.month.slice(0, 4);
  if (multiYear) for (const pt of trimmed) pt.label = `${formatMonth(pt.month)} ${pt.month.slice(2, 4)}`;
  const byKey = new Map(trimmed.map((pt) => [pt.month.slice(0, 7), pt]));
  for (const t of txs) {
    if (t.clientId !== clientId) continue;
    const pt = byKey.get(t.date.slice(0, 7));
    if (!pt) continue;
    if (t.type === "income") {
      if (t.status === "paid") pt.received += t.amount;
      else pt.outstanding += t.amount;
    } else if (t.expenseScope === "external") pt.costs += t.amount;
  }
  return trimmed;
}

/** Unpaid income for a client, oldest first, with days since the invoice date. */
export function openInvoices(clientId: string, txs: Transaction[], overdueAfterDays: number, ref = today()) {
  return txs
    .filter((t) => t.clientId === clientId && t.type === "income" && t.status !== "paid")
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => ({
      tx: t,
      status: getDisplayStatus(t, overdueAfterDays, ref),
      days: Math.max(0, Math.round((Date.parse(ref) - Date.parse(t.date)) / 86_400_000)),
    }));
}

export function periodFileSlug(p: Period) {
  return `${p.from}_to_${p.to}`;
}

