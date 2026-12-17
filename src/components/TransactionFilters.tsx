import { Search, CalendarRange, Tag, X, Users } from "lucide-react";
import { useFinance } from "@/store/FinanceContext";
import { Input, Select } from "@/components/ui/input";
import { CATEGORIES } from "@/data/categories";
import { DEFAULT_FILTERS, type DatePreset, type TransactionFilterState } from "@/lib/finance";
import { cn } from "@/lib/utils";

export type Pill = "all" | "pending" | "paid" | "this-week" | "by-category";

const PILLS: { value: Pill; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "this-week", label: "This Week" },
  { value: "by-category", label: "By Category" },
];

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "this-week", label: "This week" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "last-90", label: "Last 90 days" },
  { value: "custom", label: "Custom range…" },
];

export function activePill(f: TransactionFilterState, grouped: boolean): Pill {
  if (grouped) return "by-category";
  if (f.status === "pending") return "pending";
  if (f.status === "paid") return "paid";
  if (f.datePreset === "this-week") return "this-week";
  return "all";
}

export function TransactionFilters({
  filters,
  onChange,
  grouped,
  onGroupedChange,
  counts,
}: {
  filters: TransactionFilterState;
  onChange: (f: TransactionFilterState) => void;
  grouped: boolean;
  onGroupedChange: (g: boolean) => void;
  counts: Partial<Record<Pill, number>>;
}) {
  const { clients } = useFinance();
  const set = <K extends keyof TransactionFilterState>(k: K, v: TransactionFilterState[K]) => onChange({ ...filters, [k]: v });
  const pill = activePill(filters, grouped);

  const selectPill = (p: Pill) => {
    const base = { ...filters, status: "all" as const, datePreset: filters.datePreset === "this-week" ? ("all" as const) : filters.datePreset };
    onGroupedChange(p === "by-category");
    switch (p) {
      case "pending":
        return onChange({ ...base, status: "pending" });
      case "paid":
        return onChange({ ...base, status: "paid" });
      case "this-week":
        return onChange({ ...base, datePreset: "this-week" });
      default:
        return onChange(base);
    }
  };

  const hasActive =
    filters.search ||
    filters.category !== "all" ||
    filters.datePreset !== "all" ||
    filters.status !== "all" ||
    filters.type !== "all" ||
    filters.client !== "all" ||
    grouped;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-[minmax(0,1fr)_165px_190px_180px_175px]">
        <div className="relative col-span-2 md:col-span-4 xl:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            placeholder="Search description, notes, amount…"
            value={filters.search}
            onChange={(e) => set("search", e.target.value)}
            className="pl-10"
            aria-label="Search transactions"
          />
        </div>
        <div className="relative">
          <CalendarRange className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted" />
          <Select
            aria-label="Date range"
            value={filters.datePreset}
            onChange={(e) => {
              const v = e.target.value as DatePreset;
              onChange({ ...filters, datePreset: v });
            }}
            className="pl-10"
          >
            {DATE_PRESETS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="relative">
          <Tag className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted" />
          <Select aria-label="Category" value={filters.category} onChange={(e) => set("category", e.target.value)} className="pl-10">
            <option value="all">All categories</option>
            <optgroup label="Expenses">
              {CATEGORIES.filter((c) => c.type === "expense").map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Income">
              {CATEGORIES.filter((c) => c.type === "income").map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          </Select>
        </div>
        <div className="relative">
          <Users className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted" />
          <Select aria-label="Client" value={filters.client} onChange={(e) => set("client", e.target.value)} className="pl-10">
            <option value="all">All clients</option>
            <option value="none">No client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <Select aria-label="Transaction type" value={filters.type} onChange={(e) => set("type", e.target.value as TransactionFilterState["type"])}>
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">All expenses</option>
          <option value="internal">Internal expenses</option>
          <option value="external">External expenses</option>
        </Select>
      </div>

      {filters.datePreset === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="From date" value={filters.from} onChange={(e) => set("from", e.target.value)} className="w-auto" />
          <span className="text-xs text-muted">to</span>
          <Input type="date" aria-label="To date" value={filters.to} onChange={(e) => set("to", e.target.value)} className="w-auto" min={filters.from || undefined} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          {PILLS.map((p) => {
            const active = p.value === pill;
            return (
              <button
                key={p.value}
                onClick={() => selectPill(p.value)}
                aria-pressed={active}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors",
                  active
                    ? "border-brand-600 bg-brand-600 text-snow"
                    : "border-line bg-white text-slate-600 hover:border-brand-200 hover:text-brand-700",
                )}
              >
                {p.label}
                {counts[p.value] !== undefined && (
                  <span
                    className={cn(
                      "tabular rounded-full px-1.5 text-[10px] leading-4",
                      active ? "bg-snow/20 text-snow" : p.value === "pending" ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {counts[p.value]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {hasActive && (
          <button
            onClick={() => {
              onGroupedChange(false);
              onChange(DEFAULT_FILTERS);
            }}
            className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-slate-100 hover:text-ink"
          >
            <X className="size-3.5" /> Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
