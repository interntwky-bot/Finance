import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { TransactionFilters } from "@/components/TransactionFilters";
import { TransactionTable } from "@/components/TransactionTable";
import { endOfWeek, startOfWeek, today } from "@/lib/dates";
import { applyFilters, DEFAULT_FILTERS, type StatusFilter, type TransactionFilterState, type TypeFilter } from "@/lib/finance";
import { downloadCsv } from "@/lib/export";
import { formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";

const TYPES: TypeFilter[] = ["all", "income", "expense", "internal", "external"];

function filtersFromParams(params: URLSearchParams): TransactionFilterState {
  const status = params.get("status");
  const type = params.get("type") as TypeFilter | null;
  return {
    ...DEFAULT_FILTERS,
    search: params.get("q") ?? "",
    status: status === "pending" || status === "paid" ? (status as StatusFilter) : "all",
    category: params.get("category") ?? "all",
    client: params.get("client") ?? "all",
    type: type && TYPES.includes(type) ? type : "all",
  };
}

export default function Transactions() {
  const { transactions, clientsById } = useFinance();
  const { openTransactionModal } = useUI();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState<TransactionFilterState>(() => filtersFromParams(params));
  const [grouped, setGrouped] = useState(false);

  // React to header search / notification links that change the URL.
  const paramKey = params.toString();
  useEffect(() => {
    setFilters((f) => {
      const fromUrl = filtersFromParams(new URLSearchParams(paramKey));
      return { ...f, search: fromUrl.search, status: fromUrl.status, category: fromUrl.category, client: fromUrl.client, type: fromUrl.type };
    });
  }, [paramKey]);

  const updateFilters = (f: TransactionFilterState) => {
    setFilters(f);
    const next = new URLSearchParams();
    if (f.search) next.set("q", f.search);
    if (f.status !== "all") next.set("status", f.status);
    if (f.category !== "all") next.set("category", f.category);
    if (f.client !== "all") next.set("client", f.client);
    if (f.type !== "all") next.set("type", f.type);
    if (next.toString() !== paramKey) setParams(next, { replace: true });
  };

  const filtered = useMemo(() => applyFilters(transactions, filters), [transactions, filters]);

  const counts = useMemo(() => {
    const ws = startOfWeek(today());
    const we = endOfWeek(today());
    return {
      all: transactions.length,
      pending: transactions.filter((t) => t.status !== "paid").length,
      paid: transactions.filter((t) => t.status === "paid").length,
      "this-week": transactions.filter((t) => t.date >= ws && t.date <= we).length,
    };
  }, [transactions]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) t.type === "income" ? (income += t.amount) : (expense += t.amount);
    return { income, expense };
  }, [filtered]);

  const showingPending = filters.status === "pending";
  const pendingTotal = showingPending ? filtered.reduce((s, t) => s + t.amount, 0) : 0;

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Search, filter and manage every expense and payment."
        actions={
          <>
            <Button variant="outline" onClick={() => downloadCsv(filtered, undefined, (id) => (id ? clientsById.get(id)?.name : undefined))} disabled={!filtered.length}>
              <Download /> Export CSV
            </Button>
            <Button onClick={() => openTransactionModal()}>
              <Plus /> Log Expense / Record
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="p-4 sm:p-5">
          <TransactionFilters filters={filters} onChange={updateFilters} grouped={grouped} onGroupedChange={setGrouped} counts={counts} />
        </div>

        {showingPending && (
          <div className="mx-4 mb-4 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 sm:mx-5 sm:items-center">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-orange-600 sm:mt-0" />
            <div className="flex flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-orange-800">
                {filtered.length} Pending {filtered.length === 1 ? "Item" : "Items"} Found
              </p>
              {filtered.length > 0 && (
                <p className="tabular text-xs font-medium text-orange-700">{formatLKR(pendingTotal)} awaiting payment</p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs text-muted sm:px-5">
          <span>
            Showing <span className="font-semibold text-ink">{filtered.length}</span> of {transactions.length} transactions
          </span>
          <span className="tabular flex gap-3">
            <span>
              In: <span className="font-semibold text-emerald-600">{formatLKR(totals.income)}</span>
            </span>
            <span>
              Out: <span className="font-semibold text-ink">{formatLKR(totals.expense)}</span>
            </span>
          </span>
        </div>

        <TransactionTable
          transactions={filtered}
          groupByCategory={grouped}
          emptyTitle={showingPending ? "No pending items 🎉" : "No transactions found"}
          emptyHint={showingPending ? "Everything has been paid." : "Try changing your search or filters."}
        />
      </Card>
    </div>
  );
}
