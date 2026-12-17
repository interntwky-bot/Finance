import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { CategoryIcon } from "@/components/CategoryTag";
import { ChartTooltip } from "@/pages/Dashboard";
import { getCategory } from "@/data/categories";
import { addMonths, formatDate, formatMonth, startOfMonth, today } from "@/lib/dates";
import { expenseByCategory, monthlySeries } from "@/lib/finance";
import { downloadCsv } from "@/lib/export";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";

const RANGES = [
  { value: 1, label: "This month" },
  { value: 3, label: "Last 3 months" },
  { value: 6, label: "Last 6 months" },
  { value: 12, label: "Last 12 months" },
];

export default function Reports() {
  const { transactions, clientsById } = useFinance();
  const [months, setMonths] = useState(6);
  const ref = today();
  const from = addMonths(startOfMonth(ref), -(months - 1));

  const inRange = useMemo(() => transactions.filter((t) => t.date >= from && t.date <= ref), [transactions, from, ref]);
  const series = useMemo(() => monthlySeries(transactions, Math.max(months, 3), ref, formatMonth), [transactions, months, ref]);
  const byCategory = useMemo(() => expenseByCategory(inRange), [inRange]);

  const income = inRange.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const expenses = inRange.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const net = income - expenses;
  const scopeTotals = inRange.reduce(
    (acc, t) => {
      if (t.type === "expense") acc[t.expenseScope === "external" ? "external" : "internal"] += t.amount;
      return acc;
    },
    { internal: 0, external: 0 },
  );

  const clientRows = (() => {
    const m = new Map<string, { received: number; costs: number }>();
    for (const t of inRange) {
      if (!t.clientId) continue;
      const r = m.get(t.clientId) ?? { received: 0, costs: 0 };
      if (t.type === "income" && t.status === "paid") r.received += t.amount;
      if (t.type === "expense" && t.expenseScope === "external") r.costs += t.amount;
      m.set(t.clientId, r);
    }
    return [...m.entries()]
      .map(([id, r]) => ({ id, name: clientsById.get(id)?.name ?? "Unknown client", ...r, net: r.received - r.costs }))
      .filter((r) => r.received || r.costs)
      .sort((a, b) => b.net - a.net);
  })();

  const topExpenses = inRange
    .filter((t) => t.type === "expense")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const kpis = [
    { label: "Income", value: income, cls: "bg-tile-green" },
    { label: "Expenses", value: expenses, cls: "bg-tile-pink" },
    { label: "Net cash flow", value: net, cls: "bg-tile-blue" },
    { label: "Avg. monthly spend", value: expenses / months, cls: "bg-tile-orange" },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Reports"
        subtitle="See where the money goes and how cash flow is trending."
        actions={
          <>
            <Select aria-label="Report period" value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-44">
              {RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
            <Link
              to="/reports/clients"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-snow hover:bg-brand-700"
            >
              <FileText className="size-4" /> Client Reports
            </Link>
            <Button variant="outline" onClick={() => downloadCsv(inRange, `twky-report-${from}-to-${ref}.csv`, (id) => (id ? clientsById.get(id)?.name : undefined))}>
              <Download /> Export
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={cn("rounded-2xl p-4 sm:p-5", k.cls)}>
            <p className="text-xs font-semibold text-slate-600">{k.label}</p>
            <p className={cn("tabular mt-2 truncate text-lg font-bold tracking-tight sm:text-xl", k.value < 0 ? "text-red-600" : "text-ink")}>
              {formatLKR(k.value)}
            </p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Income vs. Expenses</CardTitle>
              <CardDescription>Monthly totals in LKR</CardDescription>
            </div>
          </CardHeader>
          <div className="h-[280px] px-2 pb-4 sm:px-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--color-muted)" }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-brand-50)" }} />
                <Bar dataKey="income" fill="var(--color-brand-500)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenses" fill="#f9a8d4" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Expense Breakdown</CardTitle>
              <CardDescription>{RANGES.find((r) => r.value === months)?.label}</CardDescription>
            </div>
          </CardHeader>
          {byCategory.length === 0 ? (
            <p className="px-5 pb-10 pt-6 text-center text-sm text-muted">No expenses in this period.</p>
          ) : (
            <>
              <div className="relative h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="total" nameKey="category" innerRadius={58} outerRadius={82} paddingAngle={2} stroke="none" isAnimationActive={false}>
                      {byCategory.map((c) => (
                        <Cell key={c.category} fill={getCategory(c.category).color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatLKR(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12, borderColor: "var(--color-line)", backgroundColor: "var(--color-white)", color: "var(--color-ink)" }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <p className="text-[11px] text-muted">Total</p>
                    <p className="tabular text-sm font-bold">{formatLKR(expenses, { compact: true })}</p>
                  </div>
                </div>
              </div>
              <ul className="space-y-2 px-5 pt-2 pb-5">
                {byCategory.map((c) => (
                  <li key={c.category} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: getCategory(c.category).color }} />
                      <span className="truncate text-slate-700">{c.category}</span>
                    </span>
                    <span className="tabular shrink-0 text-muted">
                      <span className="font-semibold text-ink">{(c.share * 100).toFixed(0)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Internal vs. External</CardTitle>
              <CardDescription>Running TWKY vs. spent on client work</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-4 px-5 pb-5">
            {[
              { label: "Internal", value: scopeTotals.internal, color: "bg-slate-500", hint: "Rent, software, salaries, own marketing" },
              { label: "External", value: scopeTotals.external, color: "bg-sky-500", hint: "Costs for specific clients / projects" },
            ].map((r) => (
              <div key={r.label}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-ink">{r.label}</span>
                  <span className="tabular font-semibold">{formatLKR(r.value)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={cn("h-full rounded-full", r.color)} style={{ width: `${expenses ? Math.max(2, (r.value / expenses) * 100) : 0}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {expenses ? `${((r.value / expenses) * 100).toFixed(0)}% of expenses · ` : ""}
                  {r.hint}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Client Profitability</CardTitle>
              <CardDescription>Received minus external costs, {RANGES.find((r) => r.value === months)?.label.toLowerCase()}</CardDescription>
            </div>
            <Link to="/reports/clients" className="shrink-0 text-xs font-semibold text-brand-600 hover:underline">
              Full client reports →
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
                  <th className="py-2.5 pr-3 pl-5">Client</th>
                  <th className="px-3 py-2.5 text-right">Received</th>
                  <th className="px-3 py-2.5 text-right">External costs</th>
                  <th className="py-2.5 pr-5 pl-3 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {clientRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 pl-5">
                      <Link to={`/reports/clients?client=${r.id}`} className="font-medium text-brand-700 hover:underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-emerald-700">{formatLKR(r.received).replace("LKR ", "")}</td>
                    <td className="tabular px-3 py-2.5 text-right text-slate-600">{r.costs ? formatLKR(r.costs).replace("LKR ", "") : "—"}</td>
                    <td className={cn("tabular py-2.5 pr-5 pl-3 text-right font-semibold", r.net < 0 && "text-red-600")}>{formatLKR(r.net).replace("LKR ", "")}</td>
                  </tr>
                ))}
                {clientRows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-sm text-muted">
                      No client activity in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category Totals</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
                  <th className="py-2.5 pr-3 pl-5">Category</th>
                  <th className="px-3 py-2.5 text-right">Items</th>
                  <th className="py-2.5 pr-5 pl-3 text-right">Total (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byCategory.map((c) => (
                  <tr key={c.category}>
                    <td className="py-2.5 pr-3 pl-5 font-medium">{c.category}</td>
                    <td className="tabular px-3 py-2.5 text-right text-muted">{c.count}</td>
                    <td className="tabular py-2.5 pr-5 pl-3 text-right font-semibold">{formatLKR(c.total).replace("LKR ", "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Largest Expenses</CardTitle>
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
            {topExpenses.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No expenses in this period.</li>}
          </ul>
        </Card>
      </section>
    </div>
  );
}
