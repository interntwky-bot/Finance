import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Download, FileText, type LucideIcon, Minus, Scale, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { CategoryIcon } from "@/components/CategoryTag";
import { ChartTooltip } from "@/components/ChartTooltip";
import { getCategory } from "@/data/categories";
import { formatDate, formatMonth, formatMonthShortYear, today } from "@/lib/dates";
import { expenseByCategory, getDisplayStatus } from "@/lib/finance";
import { downloadCsv } from "@/lib/export";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { usePeriod } from "@/store/PeriodContext";
import type { Transaction } from "@/types";

const C = {
  in: "var(--chart-in)",
  out: "var(--chart-out)",
  net: "var(--color-ink)",
  paid: "var(--chart-paid)",
  unpaid: "var(--chart-unpaid)",
  overdue: "var(--chart-overdue)",
  internal: "var(--chart-internal)",
  external: "var(--chart-external)",
};

const k = (v: number) => (Math.abs(v) >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v));
const short = (v: number) => formatLKR(v, { compact: true }).replace("LKR ", "");

interface MonthRow {
  key: string;
  label: string;
  moneyIn: number;
  moneyOut: number;
  net: number;
  paid: number;
  unpaid: number;
  overdue: number;
}

function totals(txs: Transaction[], overdueDays: number) {
  let moneyIn = 0;
  let moneyOut = 0;
  let paidIn = 0;
  for (const t of txs) {
    if (t.type === "income") {
      moneyIn += t.amount;
      if (t.status === "paid") paidIn += t.amount;
    } else moneyOut += t.amount;
  }
  const overdue = txs.filter((t) => t.type === "income" && getDisplayStatus(t, overdueDays) === "overdue").reduce((s, t) => s + t.amount, 0);
  return { moneyIn, moneyOut, net: moneyIn - moneyOut, paidIn, overdue, collected: moneyIn ? paidIn / moneyIn : 0 };
}

export default function Reports() {
  const { transactions, clientsById, settings } = useFinance();
  const period = usePeriod();
  const od = settings.overdueAfterDays;

  const inRange = useMemo(() => period.filter(transactions), [transactions, period]);
  const now = useMemo(() => totals(inRange, od), [inRange, od]);
  const prev = useMemo(
    () => (period.previous ? totals(transactions.filter((t) => t.date >= period.previous!.from && t.date <= period.previous!.to), od) : null),
    [transactions, period.previous, od],
  );

  // A month or year shows that year's 12 months; "All years" shows every month with data.
  const months = useMemo<MonthRow[]>(() => {
    let from: string;
    let to: string;
    let fmt = formatMonth;
    if (period.year !== null) {
      from = `${period.year}-01-01`;
      to = `${period.year}-12-01`;
    } else {
      const d = transactions.map((t) => t.date).sort();
      from = d[0] ?? today();
      to = d[d.length - 1] ?? today();
      fmt = formatMonthShortYear;
    }
    const rows: MonthRow[] = [];
    let y = Number(from.slice(0, 4));
    let m = Number(from.slice(5, 7));
    while (`${y}-${String(m).padStart(2, "0")}` <= to.slice(0, 7)) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      rows.push({ key, label: fmt(`${key}-01`), moneyIn: 0, moneyOut: 0, net: 0, paid: 0, unpaid: 0, overdue: 0 });
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    const byKey = new Map(rows.map((r) => [r.key, r]));
    for (const t of transactions) {
      const r = byKey.get(t.date.slice(0, 7));
      if (!r) continue;
      if (t.type === "income") {
        r.moneyIn += t.amount;
        if (t.status === "paid") r.paid += t.amount;
        else if (getDisplayStatus(t, od) === "overdue") r.overdue += t.amount;
        else r.unpaid += t.amount;
      } else r.moneyOut += t.amount;
    }
    for (const r of rows) r.net = r.moneyIn - r.moneyOut;
    return rows;
  }, [transactions, period.year, od]);

  const selectedKey = period.year !== null && period.month ? `${period.year}-${String(period.month).padStart(2, "0")}` : null;
  const dim = (key: string) => (selectedKey && key !== selectedKey ? 0.35 : 1);

  const byCategory = useMemo(() => expenseByCategory(inRange), [inRange]);
  const scope = inRange.reduce(
    (acc, t) => {
      if (t.type === "expense") acc[t.expenseScope === "external" ? "external" : "internal"] += t.amount;
      return acc;
    },
    { internal: 0, external: 0 },
  );

  const clientRows = useMemo(() => {
    const m = new Map<string, { paid: number; unpaid: number; overdue: number; costs: number }>();
    for (const t of inRange) {
      if (!t.clientId) continue;
      const r = m.get(t.clientId) ?? { paid: 0, unpaid: 0, overdue: 0, costs: 0 };
      if (t.type === "income") {
        if (t.status === "paid") r.paid += t.amount;
        else if (getDisplayStatus(t, od) === "overdue") r.overdue += t.amount;
        else r.unpaid += t.amount;
      } else if (t.expenseScope === "external") r.costs += t.amount;
      m.set(t.clientId, r);
    }
    return [...m.entries()]
      .map(([id, r]) => ({ id, name: clientsById.get(id)?.name ?? "Unknown client", ...r, billed: r.paid + r.unpaid + r.overdue, net: r.paid - r.costs }))
      .filter((r) => r.billed || r.costs)
      .sort((a, b) => b.billed - a.billed);
  }, [inRange, clientsById, od]);
  const maxBilled = Math.max(1, ...clientRows.map((r) => r.billed));

  const topExpenses = inRange
    .filter((t) => t.type === "expense")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const axis = { tickLine: false, axisLine: false, tick: { fontSize: 11, fill: "var(--color-muted)" } } as const;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Reports"
        subtitle={`Where the money came from and went in ${period.label}.`}
        actions={
          <>
            <Link
              to="/reports/clients"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-snow hover:bg-brand-700"
            >
              <FileText className="size-4" /> Client Reports
            </Link>
            <Button
              variant="outline"
              onClick={() => downloadCsv(inRange, `twky-report-${period.label.toLowerCase().replace(/\s+/g, "-")}.csv`, (id) => (id ? clientsById.get(id)?.name : undefined))}
            >
              <Download /> Export
            </Button>
          </>
        }
      />

      {/* Headline numbers */}
      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Kpi label="Money in" value={now.moneyIn} icon={TrendingUp} swatch={C.in} change={prev && delta(now.moneyIn, prev.moneyIn)} goodWhenUp prevLabel={period.previousLabel} />
        <Kpi label="Money out" value={now.moneyOut} icon={TrendingDown} swatch={C.out} change={prev && delta(now.moneyOut, prev.moneyOut)} prevLabel={period.previousLabel} />
        <Kpi label="Net (in − out)" value={now.net} icon={Scale} swatch={C.net} change={prev && delta(now.net, prev.net)} goodWhenUp prevLabel={period.previousLabel} />
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-600">Collected</p>
            <Wallet className="size-4 text-muted" />
          </div>
          <p className="tabular mt-2 text-xl font-bold text-ink">{now.moneyIn ? `${Math.round(now.collected * 100)}%` : "—"}</p>
          <StackBar
            className="mt-2.5"
            parts={[
              { label: "Paid", value: now.paidIn, color: C.paid },
              { label: "Not yet paid", value: now.moneyIn - now.paidIn - now.overdue, color: C.unpaid },
              { label: "Overdue", value: now.overdue, color: C.overdue },
            ]}
          />
          <p className="mt-1.5 text-[11px] text-muted">
            {formatLKR(now.paidIn, { compact: true })} of {formatLKR(now.moneyIn, { compact: true })} paid
            {now.overdue > 0 && <span className="font-semibold text-red-600"> · {formatLKR(now.overdue, { compact: true })} overdue</span>}
          </p>
        </Card>
      </section>

      {/* Money in vs out */}
      <Card>
        <CardHeader className="flex-wrap gap-y-2">
          <div>
            <CardTitle>Money in vs. money out</CardTitle>
            <CardDescription>
              By month, {period.year ?? "all years"}
              {selectedKey && " — selected month highlighted"}
            </CardDescription>
          </div>
          <Legend items={[{ label: "Money in", color: C.in }, { label: "Money out", color: C.out }, { label: "Net", color: C.net, line: true }]} />
        </CardHeader>
        <div className="h-[260px] px-2 pb-4 sm:h-[300px] sm:px-4">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={months} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis dataKey="label" {...axis} tick={{ fontSize: 11, fill: "var(--color-muted)" }} interval="preserveStartEnd" />
              <YAxis {...axis} width={44} tickFormatter={k} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-brand-50)", opacity: 0.6 }} />
              <Bar dataKey="moneyIn" name="Money in" fill={C.in} radius={[4, 4, 0, 0]} maxBarSize={22}>
                {months.map((r) => (
                  <Cell key={r.key} fillOpacity={dim(r.key)} />
                ))}
              </Bar>
              <Bar dataKey="moneyOut" name="Money out" fill={C.out} radius={[4, 4, 0, 0]} maxBarSize={22}>
                {months.map((r) => (
                  <Cell key={r.key} fillOpacity={dim(r.key)} />
                ))}
              </Bar>
              <Line dataKey="net" name="Net" type="monotone" stroke={C.net} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, fill: "var(--color-white)" }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-5">
        {/* Collection by month */}
        <Card className="xl:col-span-3">
          <CardHeader className="flex-wrap gap-y-2">
            <div>
              <CardTitle>Has it been paid?</CardTitle>
              <CardDescription>Client income each month, by payment status</CardDescription>
            </div>
            <Legend items={[{ label: "Paid", color: C.paid }, { label: "Not yet paid", color: C.unpaid }, { label: "Overdue", color: C.overdue }]} />
          </CardHeader>
          <div className="h-[240px] px-2 pb-4 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                <YAxis {...axis} width={44} tickFormatter={k} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-brand-50)", opacity: 0.6 }} />
                {(
                  [
                    ["paid", "Paid", C.paid],
                    ["unpaid", "Not yet paid", C.unpaid],
                    ["overdue", "Overdue", C.overdue],
                  ] as const
                ).map(([key, name, color], i) => (
                  <Bar key={key} dataKey={key} name={name} stackId="s" fill={color} stroke="var(--color-white)" strokeWidth={2} maxBarSize={26} radius={i === 2 ? [4, 4, 0, 0] : 0}>
                    {months.map((r) => (
                      <Cell key={r.key} fillOpacity={dim(r.key)} />
                    ))}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Internal vs external */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Running TWKY vs. client work</CardTitle>
              <CardDescription>How the {formatLKR(now.moneyOut, { compact: true })} spent splits</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-4 px-5 pb-5">
            <StackBar
              tall
              parts={[
                { label: "Internal", value: scope.internal, color: C.internal },
                { label: "External", value: scope.external, color: C.external },
              ]}
            />
            {[
              { label: "Internal", value: scope.internal, color: C.internal, hint: "Rent, software, salaries, own marketing" },
              { label: "External", value: scope.external, color: C.external, hint: "Spent on a specific client’s work" },
            ].map((r) => (
              <div key={r.label} className="flex items-start gap-3">
                <span className="mt-1 size-3 shrink-0 rounded" style={{ background: r.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="font-semibold text-ink">{r.label}</span>
                    <span className="tabular font-semibold text-ink">
                      {formatLKR(r.value)}
                      <span className="ml-1.5 text-xs font-medium text-muted">{now.moneyOut ? `${Math.round((r.value / now.moneyOut) * 100)}%` : ""}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-muted">{r.hint}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-5">
        {/* Spending by category */}
        <Card className="xl:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>Where the money went</CardTitle>
              <CardDescription>Expenses by category, {period.label}</CardDescription>
            </div>
          </CardHeader>
          {byCategory.length === 0 ? (
            <p className="px-5 pt-2 pb-10 text-center text-sm text-muted">No expenses in {period.label}.</p>
          ) : (
            <ul className="space-y-3 px-5 pb-5">
              {byCategory.map((c) => (
                <li key={c.category} title={`${c.category}: ${formatLKR(c.total)} · ${c.count} item${c.count === 1 ? "" : "s"}`}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2">
                      <CategoryIcon category={c.category} />
                      <span className="truncate font-medium text-ink">{c.category}</span>
                      <span className="shrink-0 text-[11px] text-muted">{c.count} item{c.count === 1 ? "" : "s"}</span>
                    </span>
                    <span className="tabular shrink-0 font-semibold text-ink">
                      {formatLKR(c.total).replace("LKR ", "")}
                      <span className="ml-1.5 inline-block w-9 text-right text-xs font-medium text-muted">{Math.round(c.share * 100)}%</span>
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded bg-slate-100">
                    <div className="h-full rounded" style={{ width: `${Math.max(1.5, (c.total / byCategory[0]!.total) * 100)}%`, background: getCategory(c.category).color }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Biggest expenses */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Biggest expenses</CardTitle>
              <CardDescription>Top 5 in {period.label}</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line border-t border-line">
            {topExpenses.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                <CategoryIcon category={t.category} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{t.description}</p>
                  <p className="text-xs text-muted">
                    {formatDate(t.date)} · {t.category}
                  </p>
                </div>
                <span className="tabular text-[13px] font-semibold">{formatLKR(t.amount)}</span>
              </li>
            ))}
            {topExpenses.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No expenses in {period.label}.</li>}
          </ul>
        </Card>
      </section>

      {/* Clients */}
      <Card>
        <CardHeader className="flex-wrap gap-y-2">
          <div>
            <CardTitle>Clients</CardTitle>
            <CardDescription>What each client was billed, how much is paid, and what TWKY kept after client costs</CardDescription>
          </div>
          <Legend items={[{ label: "Paid", color: C.paid }, { label: "Not yet paid", color: C.unpaid }, { label: "Overdue", color: C.overdue }]} />
        </CardHeader>
        {clientRows.length === 0 ? (
          <p className="px-5 pt-2 pb-10 text-center text-sm text-muted">No client activity in {period.label}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
                  <th className="py-2.5 pr-3 pl-5">Client</th>
                  <th className="w-[28%] px-3 py-2.5">Billed</th>
                  <th className="px-3 py-2.5 text-right">Paid</th>
                  <th className="px-3 py-2.5 text-right">Unpaid</th>
                  <th className="px-3 py-2.5 text-right">Costs</th>
                  <th className="py-2.5 pr-5 pl-3 text-right">Kept</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clientRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 pl-5">
                      <Link to={`/reports/clients?client=${r.id}`} className="font-semibold text-brand-700 hover:underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1" style={{ maxWidth: `${(r.billed / maxBilled) * 100}%`, minWidth: r.billed ? 6 : 0 }}>
                          <StackBar
                            parts={[
                              { label: "Paid", value: r.paid, color: C.paid },
                              { label: "Not yet paid", value: r.unpaid, color: C.unpaid },
                              { label: "Overdue", value: r.overdue, color: C.overdue },
                            ]}
                          />
                        </div>
                        <span className="tabular shrink-0 text-xs text-muted">{r.billed ? short(r.billed) : "—"}</span>
                      </div>
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-emerald-700">{r.paid ? short(r.paid) : "—"}</td>
                    <td className={cn("tabular px-3 py-2.5 text-right", r.overdue ? "font-semibold text-red-600" : "text-amber-700")}>
                      {r.unpaid + r.overdue ? short(r.unpaid + r.overdue) : "—"}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-slate-600">{r.costs ? short(r.costs) : "—"}</td>
                    <td className={cn("tabular py-2.5 pr-5 pl-3 text-right font-bold", r.net < 0 ? "text-red-600" : "text-ink")}>{short(r.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function delta(now: number, before: number) {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

function Kpi({
  label,
  value,
  icon: Icon,
  swatch,
  change,
  goodWhenUp,
  prevLabel,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  swatch: string;
  change: number | null;
  goodWhenUp?: boolean;
  prevLabel: string;
}) {
  const up = (change ?? 0) > 0.5;
  const down = (change ?? 0) < -0.5;
  const good = goodWhenUp ? up : down;
  const bad = goodWhenUp ? down : up;
  const Arrow = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <Card className="relative overflow-hidden p-4 sm:p-5">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: swatch }} aria-hidden />
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-600">{label}</p>
        <Icon className="size-4 text-muted" />
      </div>
      <p className={cn("tabular mt-2 truncate text-xl font-bold tracking-tight", value < 0 ? "text-red-600" : "text-ink")}>{formatLKR(value)}</p>
      {change !== null && prevLabel && (
        <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
              good ? "bg-emerald-50 text-emerald-700" : bad ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600",
            )}
          >
            <Arrow className="size-3" />
            {Math.abs(change).toFixed(0)}%
          </span>
          vs {prevLabel}
        </p>
      )}
    </Card>
  );
}

function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-600">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.line ? (
            <span className="h-0.5 w-3.5 rounded" style={{ background: i.color }} />
          ) : (
            <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Thin 100% bar split into coloured parts, with a 2px gap between them. */
function StackBar({ parts, tall, className }: { parts: { label: string; value: number; color: string }[]; tall?: boolean; className?: string }): ReactNode {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (!total) return <div className={cn("rounded bg-slate-100", tall ? "h-4" : "h-2", className)} />;
  return (
    <div className={cn("flex gap-0.5 overflow-hidden rounded", tall ? "h-4" : "h-2", className)}>
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <div
            key={p.label}
            title={`${p.label}: ${formatLKR(p.value)} (${Math.round((p.value / total) * 100)}%)`}
            className="h-full first:rounded-l last:rounded-r"
            style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
          />
        ))}
    </div>
  );
}
