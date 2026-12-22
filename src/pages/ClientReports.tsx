import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Download, Printer } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { ClientTypeBadge } from "@/components/ClientTypeBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { ChartTooltip } from "@/components/ChartTooltip";
import { paymentMethodLabel } from "@/data/payments";
import { formatDate, today } from "@/lib/dates";
import { downloadTableCsv } from "@/lib/export";
import { getDisplayStatus } from "@/lib/finance";
import {
  PERIOD_OPTIONS,
  clientMonthlySeries,
  clientReportRows,
  inPeriod,
  openInvoices,
  periodFileSlug,
  resolvePeriod,
  totalRows,
  type PeriodPreset,
} from "@/lib/reports";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import type { Client } from "@/types";

const num = (v: number) => formatLKR(v).replace("LKR ", "");
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Client-wise reports: a summary of every client for a period, or a full statement for one client. */
export default function ClientReports() {
  const { transactions, clients, clientsById, settings } = useFinance();
  const [params, setParams] = useSearchParams();
  const clientId = params.get("client") ?? "";
  const preset = (params.get("period") as PeriodPreset | null) ?? "this-year";
  const custom = { from: params.get("from") ?? undefined, to: params.get("to") ?? undefined };
  const client = clientId ? clientsById.get(clientId) : undefined;

  const setParam = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  // Client reports cover a client's income and the external expenses spent on them.
  const scoped = useMemo(
    () =>
      transactions.filter(
        (t) => t.clientId && (!client || t.clientId === client.id) && (t.type === "income" || t.expenseScope === "external"),
      ),
    [transactions, client],
  );
  const period = useMemo(() => resolvePeriod(preset, custom, scoped), [preset, custom.from, custom.to, scoped]); // eslint-disable-line react-hooks/exhaustive-deps
  const periodTxs = useMemo(() => inPeriod(scoped, period), [scoped, period]);

  const sortedClients = useMemo(
    () => [...clients].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)),
    [clients],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="print:hidden">
        <Link to="/reports" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" /> Reports overview
        </Link>
        <PageHeader
          title="Client Reports"
          subtitle="Billing, payments and costs per client for any period. Print or save as PDF to share."
        />
        <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
          <div className="lg:w-72">
            <label htmlFor="cr-client" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Client
            </label>
            <Select id="cr-client" value={clientId} onChange={(e) => setParam({ client: e.target.value || undefined })}>
              <option value="">All clients (summary)</option>
              {sortedClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.active ? "" : " (archived)"}
                </option>
              ))}
            </Select>
          </div>
          <div className="lg:w-48">
            <label htmlFor="cr-period" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Period
            </label>
            <Select id="cr-period" value={preset} onChange={(e) => setParam({ period: e.target.value })}>
              {PERIOD_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          {preset === "custom" && (
            <div className="grid grid-cols-2 gap-3 lg:w-80">
              <div>
                <label htmlFor="cr-from" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  From
                </label>
                <Input id="cr-from" type="date" value={custom.from ?? ""} max={custom.to} onChange={(e) => setParam({ from: e.target.value })} />
              </div>
              <div>
                <label htmlFor="cr-to" className="mb-1.5 block text-xs font-semibold text-slate-600">
                  To
                </label>
                <Input id="cr-to" type="date" value={custom.to ?? ""} min={custom.from} onChange={(e) => setParam({ to: e.target.value })} />
              </div>
            </div>
          )}
          <div className="flex gap-2 lg:ml-auto">
            <Button
              variant="outline"
              onClick={() =>
                client
                  ? exportStatement(client, periodTxs, period, settings.overdueAfterDays)
                  : exportSummary(clients, periodTxs, period, settings.overdueAfterDays)
              }
            >
              <Download /> CSV
            </Button>
            <Button onClick={() => window.print()}>
              <Printer /> Print / PDF
            </Button>
          </div>
        </Card>
      </div>

      {client ? (
        <ClientStatement client={client} txs={periodTxs} period={period} />
      ) : (
        <AllClientsSummary txs={periodTxs} period={period} onPick={(id) => setParam({ client: id })} />
      )}
    </div>
  );
}

// ───────────────────────────────────────── shared bits

function ReportTitle({ title, period, extra }: { title: string; period: { from: string; to: string; label: string }; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between print:border-slate-300">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="" width={44} height={44} className="hidden size-11 rounded-lg print:block" />
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">TWKY Finance · Client report</p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-ink">{title}</h2>
          {extra}
        </div>
      </div>
      <div className="text-xs text-muted sm:text-right">
        <p className="font-semibold text-ink">{period.label}</p>
        {period.label !== `${formatDate(period.from)} – ${formatDate(period.to)}` && (
          <p>
            {formatDate(period.from)} – {formatDate(period.to)}
          </p>
        )}
        <p>Generated {formatDate(today())}</p>
      </div>
    </div>
  );
}

function Kpis({ items }: { items: { label: string; value: string; hint?: string; cls: string; tone?: string }[] }) {
  return (
    <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 lg:grid-cols-5 print:grid-cols-5">
      {items.map((k) => (
        <div key={k.label} className={cn("print-avoid-break rounded-2xl p-4", k.cls)}>
          <p className="text-xs font-semibold text-slate-600">{k.label}</p>
          <p className={cn("tabular mt-1.5 truncate text-base font-bold tracking-tight sm:text-lg", k.tone ?? "text-ink")}>{k.value}</p>
          {k.hint && <p className="mt-0.5 text-[11px] text-muted">{k.hint}</p>}
        </div>
      ))}
    </section>
  );
}

const th = "py-2.5 px-3 text-[11px] font-semibold tracking-wide text-muted uppercase";

// ───────────────────────────────────────── all clients

function AllClientsSummary({ txs, period, onPick }: { txs: ReturnType<typeof inPeriod>; period: ReturnType<typeof resolvePeriod>; onPick: (id: string) => void }) {
  const { clients, settings } = useFinance();
  const rows = useMemo(() => clientReportRows(clients, txs, settings.overdueAfterDays), [clients, txs, settings.overdueAfterDays]);
  const total = totalRows(rows);

  return (
    <Card className="space-y-5 p-5 sm:p-6 print:border-0 print:p-0 print:shadow-none">
      <ReportTitle title="All clients — summary" period={period} extra={<p className="mt-0.5 text-xs text-muted">{rows.length} clients with activity</p>} />
      <Kpis
        items={[
          { label: "Billed", value: formatLKR(total.billed), cls: "bg-tile-blue" },
          { label: "Received", value: formatLKR(total.received), cls: "bg-tile-green", tone: "text-emerald-700" },
          {
            label: "Outstanding",
            value: formatLKR(total.outstanding),
            hint: `${total.outstandingCount} unpaid${total.overdueCount ? ` · ${total.overdueCount} overdue` : ""}`,
            cls: "bg-tile-orange",
            tone: total.outstanding ? "text-orange-700" : undefined,
          },
          { label: "External costs", value: formatLKR(total.externalCosts), cls: "bg-tile-pink" },
          { label: "Net", value: formatLKR(total.net), hint: "Received − external costs", cls: "bg-slate-100", tone: total.net < 0 ? "text-red-600" : undefined },
        ]}
      />

      <div className="-mx-5 overflow-x-auto sm:-mx-6 print:mx-0 print:overflow-visible">
        <table className="w-full min-w-[820px] text-left text-[13px] print:min-w-0 print:text-[11px]">
          <thead>
            <tr className="border-y border-line bg-slate-50/70">
              <th className={cn(th, "pl-5 sm:pl-6 print:pl-2")}>Client</th>
              <th className={cn(th, "text-right")}>Billed</th>
              <th className={cn(th, "text-right")}>Received</th>
              <th className={cn(th, "text-right")}>Outstanding</th>
              <th className={cn(th, "text-right")}>Collected</th>
              <th className={cn(th, "text-right")}>Ext. costs</th>
              <th className={cn(th, "text-right")}>Net</th>
              <th className={cn(th, "w-8 pr-5 print:hidden")} />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.client.id} onClick={() => onPick(r.client.id)} className="print-avoid-break cursor-pointer hover:bg-slate-50/70">
                <td className="py-3 pr-3 pl-5 sm:pl-6 print:py-2 print:pl-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">{r.client.name}</span>
                    <ClientTypeBadge type={r.client.type} className="print:hidden" />
                  </div>
                  {r.overdueCount > 0 && <p className="text-[11px] font-medium text-red-600">{r.overdueCount} overdue</p>}
                </td>
                <td className="tabular px-3 text-right">{num(r.billed)}</td>
                <td className="tabular px-3 text-right text-emerald-700">{num(r.received)}</td>
                <td className={cn("tabular px-3 text-right", r.outstanding ? "font-semibold text-orange-700" : "text-muted")}>{r.outstanding ? num(r.outstanding) : "—"}</td>
                <td className="tabular px-3 text-right text-slate-600">{pct(r.collectionRate)}</td>
                <td className="tabular px-3 text-right text-slate-600">{r.externalCosts ? num(r.externalCosts) : "—"}</td>
                <td className={cn("tabular px-3 text-right font-semibold", r.net < 0 && "text-red-600")}>{num(r.net)}</td>
                <td className="pr-5 text-muted print:hidden">
                  <ChevronRight className="size-4" />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-sm text-muted">
                  No client activity in this period.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-line bg-slate-50/70 font-bold">
                <td className="py-3 pr-3 pl-5 sm:pl-6 print:pl-2">Total</td>
                <td className="tabular px-3 text-right">{num(total.billed)}</td>
                <td className="tabular px-3 text-right text-emerald-700">{num(total.received)}</td>
                <td className="tabular px-3 text-right text-orange-700">{num(total.outstanding)}</td>
                <td className="tabular px-3 text-right">{pct(total.billed ? total.received / total.billed : null)}</td>
                <td className="tabular px-3 text-right">{num(total.externalCosts)}</td>
                <td className={cn("tabular px-3 text-right", total.net < 0 && "text-red-600")}>{num(total.net)}</td>
                <td className="print:hidden" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="text-[11px] text-muted print:hidden">Click a client to open their full statement. Amounts in LKR, by transaction date.</p>
      <p className="hidden text-[10px] text-muted print:block">Amounts in LKR, grouped by transaction date. Outstanding = unpaid as of {formatDate(today())}.</p>
    </Card>
  );
}

// ───────────────────────────────────────── one client

function ClientStatement({ client, txs, period }: { client: Client; txs: ReturnType<typeof inPeriod>; period: ReturnType<typeof resolvePeriod> }) {
  const { settings } = useFinance();
  const [row] = clientReportRows([client], txs, settings.overdueAfterDays);
  const s = row ?? { billed: 0, received: 0, outstanding: 0, outstandingCount: 0, overdueCount: 0, externalCosts: 0, net: 0, transactionCount: 0, collectionRate: null };
  const series = useMemo(() => clientMonthlySeries(client.id, txs, period), [client.id, txs, period]);
  const invoices = useMemo(() => openInvoices(client.id, txs, settings.overdueAfterDays), [client.id, txs, settings.overdueAfterDays]);
  const statement = useMemo(() => [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)), [txs]);
  const contact = [client.contactName, client.email, client.phone].filter(Boolean).join(" · ");

  return (
    <Card className="space-y-6 p-5 sm:p-6 print:border-0 print:p-0 print:shadow-none">
      <ReportTitle
        title={client.name}
        period={period}
        extra={
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <ClientTypeBadge type={client.type} />
            {client.type === "retainer" && client.retainerAmount ? <span>Retainer {formatLKR(client.retainerAmount)}/month</span> : null}
            {contact && <span>{contact}</span>}
            <Link to={`/clients/${client.id}`} className="font-semibold text-brand-600 hover:underline print:hidden">
              Open client page
            </Link>
          </div>
        }
      />

      <Kpis
        items={[
          { label: "Billed", value: formatLKR(s.billed), hint: `${statement.filter((t) => t.type === "income").length} invoices`, cls: "bg-tile-blue" },
          { label: "Received", value: formatLKR(s.received), hint: `${pct(s.collectionRate)} collected`, cls: "bg-tile-green", tone: "text-emerald-700" },
          {
            label: "Outstanding",
            value: formatLKR(s.outstanding),
            hint: `${s.outstandingCount} unpaid${s.overdueCount ? ` · ${s.overdueCount} overdue` : ""}`,
            cls: "bg-tile-orange",
            tone: s.outstanding ? "text-orange-700" : undefined,
          },
          { label: "External costs", value: formatLKR(s.externalCosts), hint: "Spent on this client", cls: "bg-tile-pink" },
          { label: "Net", value: formatLKR(s.net), hint: "Received − external costs", cls: "bg-slate-100", tone: s.net < 0 ? "text-red-600" : undefined },
        ]}
      />

      {series.length > 1 && (
        <section className="print-avoid-break">
          <CardHeader className="px-0 pt-0">
            <div>
              <CardTitle>Month by month</CardTitle>
              <CardDescription>Received, still unpaid and external costs, by transaction month</CardDescription>
            </div>
          </CardHeader>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-muted)" }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--color-brand-50)" }} />
                <Bar dataKey="received" stackId="inc" fill="#10b981" maxBarSize={26} isAnimationActive={false} />
                <Bar dataKey="outstanding" stackId="inc" fill="#fb923c" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                <Bar dataKey="costs" fill="#f9a8d4" radius={[6, 6, 0, 0]} maxBarSize={26} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-muted">
            {[
              ["#10b981", "Received"],
              ["#fb923c", "Unpaid"],
              ["#f9a8d4", "External costs"],
            ].map(([c, l]) => (
              <span key={l} className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: c }} /> {l}
              </span>
            ))}
          </div>
        </section>
      )}

      {invoices.length > 0 && (
        <section className="print-avoid-break">
          <h3 className="mb-2 text-sm font-semibold text-ink">Awaiting payment</h3>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {invoices.map(({ tx, status, days }) => (
              <li key={tx.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{tx.description}</p>
                  <p className="text-xs text-muted">
                    Dated {formatDate(tx.date)} · {days} days ago
                  </p>
                </div>
                <StatusBadge status={status} />
                <span className="tabular w-28 text-right font-semibold">{num(tx.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold text-ink">Statement</h3>
        <div className="-mx-5 overflow-x-auto sm:-mx-6 print:mx-0 print:overflow-visible">
          <table className="w-full min-w-[820px] text-left text-[13px] print:min-w-0 print:text-[11px]">
            <thead>
              <tr className="border-y border-line bg-slate-50/70">
                <th className={cn(th, "pl-5 sm:pl-6 print:pl-2")}>Date</th>
                <th className={th}>Description</th>
                <th className={th}>Type</th>
                <th className={th}>Status</th>
                <th className={th}>Paid on / method</th>
                <th className={cn(th, "text-right")}>Income</th>
                <th className={cn(th, "pr-5 text-right sm:pr-6 print:pr-2")}>Ext. cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {statement.map((t) => {
                const st = getDisplayStatus(t, settings.overdueAfterDays);
                const paidInfo = t.status === "paid" ? [t.paidDate ? formatDate(t.paidDate) : "", paymentMethodLabel(t.paymentMethod), t.paymentReference].filter(Boolean).join(" · ") : "";
                return (
                  <tr key={t.id} className="print-avoid-break">
                    <td className="tabular py-2.5 pr-3 pl-5 whitespace-nowrap text-slate-600 sm:pl-6 print:pl-2">{formatDate(t.date)}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-ink">{t.description}</p>
                      <p className="text-[11px] text-muted">{t.category}</p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{t.type === "income" ? "Income" : "External expense"}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={st} />
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{paidInfo || "—"}</td>
                    <td className="tabular px-3 py-2.5 text-right font-semibold text-emerald-700">{t.type === "income" ? num(t.amount) : ""}</td>
                    <td className="tabular py-2.5 pr-5 pl-3 text-right font-semibold text-slate-700 sm:pr-6 print:pr-2">{t.type === "expense" ? num(t.amount) : ""}</td>
                  </tr>
                );
              })}
              {statement.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                    No transactions for {client.name} in this period.
                  </td>
                </tr>
              )}
            </tbody>
            {statement.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-line bg-slate-50/70 font-bold">
                  <td colSpan={5} className="py-3 pr-3 pl-5 sm:pl-6 print:pl-2">
                    Total · {statement.length} entries
                  </td>
                  <td className="tabular px-3 text-right text-emerald-700">{num(s.billed)}</td>
                  <td className="tabular pr-5 pl-3 text-right sm:pr-6 print:pr-2">{num(s.externalCosts)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
      <p className="text-[11px] text-muted">
        Amounts in LKR. Billed = all income dated in the period; outstanding = still unpaid as of {formatDate(today())}. Only expenses marked
        “External” for this client are included.
      </p>
    </Card>
  );
}

// ───────────────────────────────────────── CSV

function exportSummary(clients: Client[], txs: ReturnType<typeof inPeriod>, period: ReturnType<typeof resolvePeriod>, overdueDays: number) {
  const rows = clientReportRows(clients, txs, overdueDays);
  const t = totalRows(rows);
  downloadTableCsv(`twky-client-summary-${periodFileSlug(period)}.csv`, [
    ["Client", "Type", "Billed", "Received", "Outstanding", "Unpaid items", "Overdue items", "Collected %", "External costs", "Net"],
    ...rows.map((r) => [
      r.client.name,
      r.client.type,
      r.billed.toFixed(2),
      r.received.toFixed(2),
      r.outstanding.toFixed(2),
      r.outstandingCount,
      r.overdueCount,
      r.collectionRate === null ? "" : Math.round(r.collectionRate * 100),
      r.externalCosts.toFixed(2),
      r.net.toFixed(2),
    ]),
    ["Total", "", t.billed.toFixed(2), t.received.toFixed(2), t.outstanding.toFixed(2), t.outstandingCount, t.overdueCount, t.billed ? Math.round((t.received / t.billed) * 100) : "", t.externalCosts.toFixed(2), t.net.toFixed(2)],
  ]);
}

function exportStatement(client: Client, txs: ReturnType<typeof inPeriod>, period: ReturnType<typeof resolvePeriod>, overdueDays: number) {
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
  downloadTableCsv(`twky-${slug(client.name)}-statement-${periodFileSlug(period)}.csv`, [
    ["Date", "Description", "Category", "Type", "Status", "Income (LKR)", "External cost (LKR)", "Paid / received on", "Method", "Reference", "Notes"],
    ...sorted.map((t) => [
      t.date,
      t.description,
      t.category,
      t.type === "income" ? "Income" : "External expense",
      getDisplayStatus(t, overdueDays),
      t.type === "income" ? t.amount.toFixed(2) : "",
      t.type === "expense" ? t.amount.toFixed(2) : "",
      t.status === "paid" ? t.paidDate : "",
      paymentMethodLabel(t.paymentMethod),
      t.paymentReference,
      t.notes,
    ]),
  ]);
}
