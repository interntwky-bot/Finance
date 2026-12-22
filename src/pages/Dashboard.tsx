import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Clock, Receipt, Target, Wallet, TrendingDown, TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SummaryCard } from "@/components/SummaryCard";
import { TransactionTable } from "@/components/TransactionTable";
import { formatMonth, formatMonthShortYear, greeting, today } from "@/lib/dates";
import { computePeriodStats, seriesBetween, summarizeClient } from "@/lib/finance";
import { cn, formatLKR, initials } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { usePeriod } from "@/store/PeriodContext";


export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="tabular flex items-center gap-2 text-slate-600">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="capitalize">{p.name}</span>
          <span className="ml-auto pl-3 font-semibold text-ink">{formatLKR(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { transactions, clients, settings } = useFinance();
  const period = usePeriod();
  const navigate = useNavigate();

  const inPeriod = useMemo(() => period.filter(transactions), [period, transactions]);
  const stats = useMemo(
    () => computePeriodStats(transactions, settings, period.range, period.monthCount),
    [transactions, settings, period.range, period.monthCount],
  );
  const prevExpenses = useMemo(
    () => (period.previous ? computePeriodStats(transactions, settings, period.previous, 1).expenses : 0),
    [transactions, settings, period.previous],
  );

  // A month or a year shows that year's 12 months; "All years" shows every month with data.
  const series = useMemo(() => {
    if (period.year !== null) return seriesBetween(transactions, `${period.year}-01-01`, `${period.year}-12-01`, formatMonth);
    const dates = transactions.map((t) => t.date).sort();
    const first = dates[0] ?? today();
    const last = dates[dates.length - 1] ?? today();
    return seriesBetween(transactions, first, last, formatMonthShortYear);
  }, [transactions, period.year]);

  const owing = useMemo(
    () =>
      clients
        .map((client) => ({ client, s: summarizeClient(client.id, inPeriod, settings.overdueAfterDays) }))
        .filter((x) => x.s.outstanding > 0)
        .sort((a, b) => b.s.outstanding - a.s.outstanding)
        .slice(0, 6),
    [clients, inPeriod, settings.overdueAfterDays],
  );
  const recent = inPeriod.slice(0, 8);

  const expenseDelta = period.previous && prevExpenses > 0 ? ((stats.expenses - prevExpenses) / prevExpenses) * 100 : null;
  const overBudget = stats.budgetRemaining < 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{greeting()}!</h1>
          <p className="mt-1 text-sm text-muted">Keep track of your finances, stay on budget.</p>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-label="Summary">
        <SummaryCard
          title={period.range ? `Balance at end of ${period.month ? "month" : "year"}` : "Total Balance"}
          value={formatLKR(stats.balance)}
          icon={Wallet}
          tone="green"
          footer={
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="size-3.5 text-emerald-600" />
              <span className="tabular font-semibold text-emerald-700">{formatLKR(stats.received, { compact: true })}</span> received in {period.label}
            </span>
          }
        />
        <SummaryCard
          title="Expenses"
          value={formatLKR(stats.expenses)}
          icon={Receipt}
          tone="pink"
          footer={
            <div className="space-y-0.5">
              <p>
                Internal <span className="tabular font-semibold text-ink">{formatLKR(stats.internal, { compact: true })}</span>
                {" · "}External <span className="tabular font-semibold text-sky-700">{formatLKR(stats.external, { compact: true })}</span>
              </p>
              {expenseDelta !== null && (
                <p className="inline-flex items-center gap-1">
                  {expenseDelta > 0 ? <TrendingUp className="size-3.5 text-pink-600" /> : <TrendingDown className="size-3.5 text-emerald-600" />}
                  <span className={cn("font-semibold", expenseDelta > 0 ? "text-pink-700" : "text-emerald-700")}>{Math.abs(expenseDelta).toFixed(0)}%</span>
                  {expenseDelta > 0 ? "more" : "less"} than {period.previousLabel}
                </p>
              )}
            </div>
          }
        />
        <SummaryCard
          title="Unpaid Items"
          value={
            <span>
              {stats.unpaidCount} <span className="text-sm font-semibold text-slate-500">items</span>
            </span>
          }
          icon={Clock}
          tone="orange"
          onClick={() => navigate("/payments")}
          footer={
            <div className="space-y-0.5">
              <p>
                To receive <span className="tabular font-semibold text-orange-700">{formatLKR(stats.receivableAmount, { compact: true })}</span>
                {" · "}To pay <span className="tabular font-semibold text-ink">{formatLKR(stats.payableAmount, { compact: true })}</span>
              </p>
              {stats.overdueCount > 0 && <p className="font-semibold text-red-600">{stats.overdueCount} overdue</p>}
            </div>
          }
        />
        <SummaryCard
          title={period.month ? "Budget Remaining" : `Budget Remaining (${period.monthCount} months)`}
          value={<span className={cn(overBudget && "text-red-600")}>{formatLKR(stats.budgetRemaining)}</span>}
          icon={Target}
          tone="blue"
          footer={
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white">
                <div
                  className={cn("h-full rounded-full", overBudget ? "bg-red-500" : stats.budgetUsedPct > 80 ? "bg-orange-500" : "bg-blue-500")}
                  style={{ width: `${stats.budgetUsedPct}%` }}
                />
              </div>
              <p className="mt-1.5">
                {stats.budgetUsedPct.toFixed(0)}% of {formatLKR(stats.budget, { compact: true })} used
              </p>
            </div>
          }
        />
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Cash Flow</CardTitle>
              <CardDescription>Income vs. expenses — {period.year ?? "all years"}, by month</CardDescription>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-brand-500" /> Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-pink-400" /> Expenses
              </span>
            </div>
          </CardHeader>
          <div className="h-[240px] px-2 pb-4 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gIncome" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gExpense" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f472b6" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#f472b6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--color-muted)" }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--color-brand-200)" }} />
                <Area type="monotone" dataKey="income" stroke="var(--color-brand-500)" strokeWidth={2.2} fill="url(#gIncome)" />
                <Area type="monotone" dataKey="expenses" stroke="#f472b6" strokeWidth={2.2} fill="url(#gExpense)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Who Owes TWKY</CardTitle>
              <CardDescription>Unpaid in {period.label}</CardDescription>
            </div>
            <Link to="/payments" className="text-xs font-semibold text-brand-600 hover:underline">
              Payments
            </Link>
          </CardHeader>
          <ul className="space-y-1 px-3 pb-4">
            {owing.length === 0 && <li className="py-8 text-center text-sm text-muted">Nothing unpaid in {period.label}.</li>}
            {owing.map(({ client, s }) => (
              <li key={client.id}>
                <Link to={`/clients/${client.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-xs font-bold text-brand-700">{initials(client.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{client.name}</span>
                    <span className="block text-xs text-muted">
                      {s.outstandingCount} unpaid{s.overdueCount > 0 && <span className="font-semibold text-red-600"> · {s.overdueCount} overdue</span>}
                    </span>
                  </span>
                  <span className="tabular text-[13px] font-semibold text-orange-700">{formatLKR(s.outstanding, { compact: true })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Transactions</CardTitle>
            <CardDescription>Latest in {period.label}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/transactions")}>
              View all <ArrowRight />
            </Button>
          </div>
        </CardHeader>
        <TransactionTable
          transactions={recent}
          compact
          emptyTitle={`Nothing recorded in ${period.label}`}
          emptyHint="Use the blue + New button to add something."
        />
      </Card>
    </div>
  );
}
