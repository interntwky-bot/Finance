import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, Download, History, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { RecordPaymentDialog } from "@/components/RecordPaymentDialog";
import { ScopeTag } from "@/components/ScopeTag";
import { StatusBadge } from "@/components/StatusBadge";
import { paymentMethodLabel } from "@/data/payments";
import { formatDate, today } from "@/lib/dates";
import { agingBucket, getDisplayStatus } from "@/lib/finance";
import { downloadCsv } from "@/lib/export";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { usePeriod } from "@/store/PeriodContext";
import { useUI } from "@/store/UIContext";
import type { Transaction } from "@/types";

type Tab = "receive" | "pay" | "history";
const BUCKETS = ["Not due", "1–30 days", "31–60 days", "61–90 days", "90+ days"];

export default function Payments() {
  const { transactions, clientsById, settings } = useFinance();
  const period = usePeriod();
  const { openTransactionModal } = useUI();
  const [params, setParams] = useSearchParams();
  const tab: Tab = (["receive", "pay", "history"] as Tab[]).includes(params.get("tab") as Tab) ? (params.get("tab") as Tab) : "receive";
  const setTab = (t: Tab) => setParams(t === "receive" ? {} : { tab: t }, { replace: true });
  const [paying, setPaying] = useState<Transaction | null>(null);
  const [search, setSearch] = useState("");

  const ref = today();
  const clientName = (t: Transaction) => (t.clientId ? clientsById.get(t.clientId)?.name : undefined);
  const matches = (t: Transaction) => {
    const q = search.trim().toLowerCase();
    return !q || `${t.description} ${clientName(t) ?? ""} ${t.paymentReference ?? ""}`.toLowerCase().includes(q);
  };

  const receivables = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income" && t.status !== "paid" && period.inPeriod(t.date))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [transactions, period],
  );
  const payables = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "expense" && t.status !== "paid" && period.inPeriod(t.date))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [transactions, period],
  );
  const history = useMemo(
    () =>
      transactions
        .filter((t) => t.status === "paid" && period.inPeriod(t.paidDate ?? t.date))
        .sort((a, b) => (b.paidDate ?? b.date).localeCompare(a.paidDate ?? a.date) || b.updatedAt.localeCompare(a.updatedAt)),
    [transactions, period],
  );

  const sum = (list: Transaction[]) => list.reduce((s, t) => s + t.amount, 0);
  const receivedInPeriod = sum(history.filter((t) => t.type === "income"));
  const paidInPeriod = sum(history.filter((t) => t.type === "expense"));
  /** Unpaid items dated outside the chosen period, so nothing owed gets forgotten. */
  const unpaidElsewhere = transactions.filter((t) => t.status !== "paid" && !period.inPeriod(t.date) && (tab === "pay" ? t.type === "expense" : t.type === "income"));

  const aging = useMemo(() => {
    const m = new Map<string, number>(BUCKETS.map((b) => [b, 0]));
    for (const t of receivables) m.set(agingBucket(t.date, ref), (m.get(agingBucket(t.date, ref)) ?? 0) + t.amount);
    return m;
  }, [receivables, ref]);

  /** Receivables grouped by client, biggest debt first. */
  const byClient = useMemo(() => {
    const groups = new Map<string, Transaction[]>();
    for (const t of receivables.filter(matches)) {
      const key = t.clientId ?? "_none";
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    return [...groups.entries()]
      .map(([key, items]) => ({
        key,
        name: key === "_none" ? "No client" : (clientsById.get(key)?.name ?? "Unknown client"),
        items,
        total: items.reduce((s, t) => s + t.amount, 0),
      }))
      .sort((a, b) => b.total - a.total);
  }, [receivables, clientsById, search]);

  const tabs: { v: Tab; label: string; icon: typeof History; count: number }[] = [
    { v: "receive", label: "To Receive", icon: ArrowDownLeft, count: receivables.length },
    { v: "pay", label: "To Pay", icon: ArrowUpRight, count: payables.length },
    { v: "history", label: "Payment History", icon: History, count: history.length },
  ];

  const pendingRow = (t: Transaction, showClient: boolean) => {
    const status = getDisplayStatus(t, settings.overdueAfterDays);
    const name = clientName(t);
    return (
      <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1 basis-60">
          <p className="truncate text-sm font-semibold text-ink">{t.description}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {t.type === "expense" && <ScopeTag scope={t.expenseScope ?? "internal"} />}
            {showClient && name && (
              <Link to={`/clients/${t.clientId}`} className="font-medium text-brand-700 hover:underline">
                {name}
              </Link>
            )}
            <span>
              {t.type === "income" ? "Due" : "Dated"} {formatDate(t.date)} · {agingBucket(t.date, ref)}
            </span>
          </p>
        </div>
        <StatusBadge status={status} />
        <span className="tabular w-28 text-right text-sm font-semibold">{formatLKR(t.amount).replace("LKR ", "")}</span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="success" onClick={() => setPaying(t)}>
            {t.type === "income" ? "Record Payment" : "Mark as Paid"}
          </Button>
          <Button variant="ghost" size="icon-sm" title="Edit" aria-label="Edit" onClick={() => openTransactionModal(t)}>
            <Pencil />
          </Button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        subtitle={`What’s owed and what was paid in ${period.label}.`}
        actions={
          tab === "history" && (
            <Button variant="outline" onClick={() => downloadCsv(history.filter(matches), `twky-payments-${ref}.csv`, (id) => (id ? clientsById.get(id)?.name : undefined))}>
              <Download /> Export
            </Button>
          )
        }
      />

      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl bg-tile-orange p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">To receive from clients</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(sum(receivables))}</p>
          <p className="mt-1 text-xs text-slate-600">{receivables.length} unpaid</p>
        </div>
        <div className="rounded-2xl bg-tile-pink p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">To pay (TWKY owes)</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(sum(payables))}</p>
          <p className="mt-1 text-xs text-slate-600">{payables.length} unpaid</p>
        </div>
        <div className="rounded-2xl bg-tile-green p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">Received</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(receivedInPeriod)}</p>
        </div>
        <div className="rounded-2xl bg-tile-blue p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">Paid out</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(paidInPeriod)}</p>
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {tabs.map(({ v, label, icon: Icon, count }) => (
              <button
                key={v}
                onClick={() => setTab(v)}
                aria-pressed={tab === v}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors",
                  tab === v ? "border-brand-600 bg-brand-600 text-snow" : "border-line bg-white text-slate-600 hover:text-brand-700",
                )}
              >
                <Icon className="size-3.5" /> {label}
                <span className={cn("tabular rounded-full px-1.5 text-[10px] leading-4", tab === v ? "bg-snow/20" : "bg-slate-100 text-slate-500")}>{count}</span>
              </button>
            ))}
          </div>
          <div className="relative md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <Input type="search" placeholder="Search…" aria-label="Search payments" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>
        </div>

        {tab !== "history" && unpaidElsewhere.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-orange-50/60 px-4 py-2.5 text-xs text-orange-800 sm:px-5">
            <span>
              <b>{unpaidElsewhere.length}</b> more unpaid ({formatLKR(sum(unpaidElsewhere))}) from other months.
            </span>
            <button onClick={() => period.setPeriod({ year: null, month: null })} className="font-semibold text-brand-700 hover:underline">
              Show all years
            </button>
          </div>
        )}

        {tab === "receive" && (
          <>
            {receivables.length > 0 && (
              <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-5">
                {BUCKETS.map((b) => (
                  <div key={b} className="bg-white px-4 py-3">
                    <p className="text-[11px] font-semibold text-muted">{b === "Not due" ? "Not yet due" : `${b} late`}</p>
                    <p className={cn("tabular mt-0.5 text-sm font-bold", (aging.get(b) ?? 0) > 0 && b !== "Not due" && b !== "1–30 days" ? "text-red-600" : "text-ink")}>
                      {formatLKR(aging.get(b) ?? 0, { compact: true })}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {byClient.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-muted">Nothing to collect in {period.label}.</p>
            ) : (
              byClient.map((g) => (
                <div key={g.key}>
                  <div className="flex items-center justify-between border-b border-line bg-brand-50/40 px-4 py-2 sm:px-5">
                    {g.key === "_none" ? (
                      <span className="text-xs font-semibold text-brand-800">{g.name}</span>
                    ) : (
                      <Link to={`/clients/${g.key}`} className="text-xs font-semibold text-brand-800 hover:underline">
                        {g.name}
                      </Link>
                    )}
                    <span className="tabular text-xs font-semibold text-brand-800">
                      {g.items.length} · {formatLKR(g.total)}
                    </span>
                  </div>
                  <ul className="divide-y divide-line border-b border-line">{g.items.map((t) => pendingRow(t, false))}</ul>
                </div>
              ))
            )}
          </>
        )}

        {tab === "pay" &&
          (payables.filter(matches).length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-muted">Nothing to pay in {period.label}.</p>
          ) : (
            <ul className="divide-y divide-line">{payables.filter(matches).map((t) => pendingRow(t, true))}</ul>
          ))}

        {tab === "history" &&
          (history.filter(matches).length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-muted">No payments in {period.label}.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
                    <th className="py-2.5 pr-3 pl-5">Paid on</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5">Client</th>
                    <th className="px-3 py-2.5">Method</th>
                    <th className="px-3 py-2.5">Reference</th>
                    <th className="py-2.5 pr-5 pl-3 text-right">Amount (LKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {history.filter(matches).map((t) => {
                    const name = clientName(t);
                    return (
                      <tr key={t.id} onClick={() => openTransactionModal(t)} className="cursor-pointer hover:bg-slate-50/70">
                        <td className="tabular py-2.5 pr-3 pl-5 whitespace-nowrap text-slate-600">{formatDate(t.paidDate ?? t.date)}</td>
                        <td className="max-w-[280px] px-3 py-2.5">
                          <p className="truncate font-medium">{t.description}</p>
                          {t.type === "expense" && <ScopeTag scope={t.expenseScope ?? "internal"} className="mt-0.5" />}
                        </td>
                        <td className="px-3 py-2.5">
                          {name ? (
                            <Link to={`/clients/${t.clientId}`} onClick={(e) => e.stopPropagation()} className="font-medium text-brand-700 hover:underline">
                              {name}
                            </Link>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{paymentMethodLabel(t.paymentMethod) ?? <span className="text-muted">—</span>}</td>
                        <td className="px-3 py-2.5 text-slate-600">{t.paymentReference ?? <span className="text-muted">—</span>}</td>
                        <td className={cn("tabular py-2.5 pr-5 pl-3 text-right font-semibold whitespace-nowrap", t.type === "income" ? "text-emerald-600" : "text-ink")}>
                          {t.type === "income" ? "+" : "-"}
                          {formatLKR(t.amount).replace("LKR ", "")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
      </Card>

      <RecordPaymentDialog tx={paying} onClose={() => setPaying(null)} />
    </div>
  );
}
