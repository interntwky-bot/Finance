import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addMonths, endOfMonth, today } from "@/lib/dates";
import { useFinance } from "@/store/FinanceContext";
import type { Transaction } from "@/types";

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** year null = all years; month null = the whole year. Month is 1–12. */
export interface PeriodChoice {
  year: number | null;
  month: number | null;
}

export interface DateRange {
  from: string;
  to: string;
}

interface PeriodContextValue extends PeriodChoice {
  setPeriod(p: PeriodChoice): void;
  /** Move one month (or one year when a whole year is shown). */
  step(dir: -1 | 1): void;
  /** Inclusive date range, or null for "All years". */
  range: DateRange | null;
  /** The period just before this one (same length), or null for "All years". */
  previous: DateRange | null;
  label: string;
  /** Short label for comparisons, e.g. "last month" / "2026". */
  previousLabel: string;
  /** Number of months covered (for budgets and averages). */
  monthCount: number;
  /** Years to offer in the picker: every year with data, plus this year and next. */
  years: number[];
  inPeriod(date: string): boolean;
  /** Transactions dated inside the period. */
  filter(txs: Transaction[]): Transaction[];
  /** Today if it falls in the period, otherwise the period's first day. */
  defaultDate(): string;
  /** Year used by per-year views (retainer tracker): the chosen year, or this year. */
  focusYear: number;
}

const KEY = "twky.period.v1";
const PeriodContext = createContext<PeriodContextValue | null>(null);

function current(): PeriodChoice {
  const t = today();
  return { year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
}
const pad = (m: number) => String(m).padStart(2, "0");

export function rangeOf(p: PeriodChoice): DateRange | null {
  if (p.year === null) return null;
  if (p.month === null) return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  const from = `${p.year}-${pad(p.month)}-01`;
  return { from, to: endOfMonth(from) };
}

export function PeriodProvider({ children }: { children: ReactNode }) {
  const { transactions } = useFinance();
  // Per browser tab, so each new visit opens on the current month.
  const [choice, setChoice] = useState<PeriodChoice>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as PeriodChoice | null;
      if (saved && (saved.year === null || Number.isInteger(saved.year))) return saved;
    } catch {
      /* ignore */
    }
    return current();
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(choice));
    } catch {
      /* ignore */
    }
  }, [choice]);

  const years = useMemo(() => {
    const now = Number(today().slice(0, 4));
    const set = new Set<number>([now, now + 1]);
    for (const t of transactions) set.add(Number(t.date.slice(0, 4)));
    if (choice.year !== null) set.add(choice.year);
    return [...set].sort((a, b) => b - a);
  }, [transactions, choice.year]);

  const setPeriod = useCallback((p: PeriodChoice) => setChoice(p.year === null ? { year: null, month: null } : p), []);

  const step = useCallback((dir: -1 | 1) => {
    setChoice((c) => {
      if (c.year === null) return c;
      if (c.month === null) return { year: c.year + dir, month: null };
      const d = addMonths(`${c.year}-${pad(c.month)}-01`, dir);
      return { year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) };
    });
  }, []);

  const value = useMemo<PeriodContextValue>(() => {
    const range = rangeOf(choice);
    let previous: DateRange | null = null;
    let label = "All years";
    let previousLabel = "";
    let monthCount = 1;
    if (choice.year !== null && choice.month !== null) {
      const prevStart = addMonths(range!.from, -1);
      previous = { from: prevStart, to: endOfMonth(prevStart) };
      label = `${MONTH_NAMES[choice.month - 1]} ${choice.year}`;
      previousLabel = MONTH_NAMES[Number(prevStart.slice(5, 7)) - 1]!;
    } else if (choice.year !== null) {
      previous = rangeOf({ year: choice.year - 1, month: null });
      label = String(choice.year);
      previousLabel = String(choice.year - 1);
      monthCount = 12;
    } else {
      const dates = transactions.map((t) => t.date).sort();
      const first = dates[0] ?? today();
      const last = dates[dates.length - 1] ?? today();
      monthCount = (Number(last.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(last.slice(5, 7)) - Number(first.slice(5, 7)) + 1;
    }
    const inPeriod = (date: string) => !range || (date >= range.from && date <= range.to);
    return {
      ...choice,
      setPeriod,
      step,
      range,
      previous,
      label,
      previousLabel,
      monthCount: Math.max(1, monthCount),
      years,
      inPeriod,
      filter: (txs) => (range ? txs.filter((t) => inPeriod(t.date)) : txs),
      defaultDate: () => {
        const t = today();
        return !range || inPeriod(t) ? t : range.from;
      },
      focusYear: choice.year ?? Number(today().slice(0, 4)),
    };
  }, [choice, setPeriod, step, years, transactions]);

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>;
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error("usePeriod must be used inside <PeriodProvider>");
  return ctx;
}
