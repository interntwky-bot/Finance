import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { today } from "@/lib/dates";
import { MONTH_NAMES, usePeriod } from "@/store/PeriodContext";

const selectCls =
  "h-9 cursor-pointer appearance-none rounded-lg border-0 bg-transparent px-2 text-[13px] font-semibold text-ink hover:bg-slate-100 focus:ring-2 focus:ring-brand-200 focus:outline-none";

/** Year + month picker shared by every page that shows money over time. */
export function PeriodPicker({ className }: { className?: string }) {
  const { year, month, setPeriod, step, years } = usePeriod();
  const now = today();
  const isNow = year === Number(now.slice(0, 4)) && month === Number(now.slice(5, 7));
  const arrow = "grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className={cn("flex items-center gap-0.5 rounded-xl border border-line bg-white p-0.5", className)} role="group" aria-label="Time period">
      <CalendarDays className="mx-1.5 hidden size-4 text-brand-600 sm:block" />
      <button onClick={() => step(-1)} disabled={year === null} className={arrow} aria-label={month ? "Previous month" : "Previous year"}>
        <ChevronLeft className="size-4" />
      </button>
      <select
        aria-label="Month"
        value={month ?? ""}
        disabled={year === null}
        onChange={(e) => setPeriod({ year, month: e.target.value ? Number(e.target.value) : null })}
        className={cn(selectCls, "disabled:text-muted")}
      >
        <option value="">Whole year</option>
        {MONTH_NAMES.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label="Year"
        value={year ?? ""}
        onChange={(e) => setPeriod({ year: e.target.value ? Number(e.target.value) : null, month: e.target.value ? month : null })}
        className={selectCls}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
        <option value="">All years</option>
      </select>
      <button onClick={() => step(1)} disabled={year === null} className={arrow} aria-label={month ? "Next month" : "Next year"}>
        <ChevronRight className="size-4" />
      </button>
      {!isNow && (
        <button
          onClick={() => setPeriod({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) })}
          className="ml-0.5 h-8 rounded-lg px-2 text-xs font-semibold text-brand-600 hover:bg-brand-50"
        >
          Today
        </button>
      )}
    </div>
  );
}
