import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, Clock, CircleDashed } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDisplayStatus } from "@/lib/finance";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { MONTH_NAMES, usePeriod } from "@/store/PeriodContext";
import { useUI } from "@/store/UIContext";
import type { Client, Transaction } from "@/types";

type CellStatus = "paid" | "partial" | "pending" | "overdue";
interface Cell {
  status: CellStatus;
  paid: number;
  unpaid: number;
  items: Transaction[];
}

const STYLE: Record<CellStatus, { cls: string; label: string; icon: typeof Check }> = {
  paid: { cls: "bg-emerald-100 text-emerald-800 hover:bg-emerald-200/70", label: "Paid", icon: Check },
  partial: { cls: "bg-amber-100 text-amber-800 hover:bg-amber-200/70", label: "Part paid", icon: CircleDashed },
  pending: { cls: "bg-orange-100 text-orange-800 hover:bg-orange-200/70", label: "Not paid yet", icon: Clock },
  overdue: { cls: "bg-red-100 text-red-700 hover:bg-red-200/70", label: "Overdue", icon: AlertTriangle },
};

const short = (n: number) => formatLKR(n, { compact: true }).replace("LKR ", "");
const pad = (m: number) => String(m).padStart(2, "0");

/** Clients × months grid of money in, coloured by whether it has been paid. */
export function PaymentStatusTable() {
  const { transactions, clients, settings } = useFinance();
  const { focusYear: year, month: selectedMonth, year: chosenYear } = usePeriod();
  const { openReceivePayment, openTransactionModal } = useUI();
  const navigate = useNavigate();

  const rows = useMemo(() => {
    const byClient = new Map<string, (Cell | null)[]>();
    for (const t of transactions) {
      if (t.type !== "income" || Number(t.date.slice(0, 4)) !== year) continue;
      const key = t.clientId ?? "_none";
      const cells = byClient.get(key) ?? Array.from({ length: 12 }, () => null);
      const m = Number(t.date.slice(5, 7)) - 1;
      const c = cells[m] ?? { status: "paid" as CellStatus, paid: 0, unpaid: 0, items: [] };
      c.items.push(t);
      if (t.status === "paid") c.paid += t.amount;
      else c.unpaid += t.amount;
      cells[m] = c;
      byClient.set(key, cells);
    }
    for (const cells of byClient.values()) {
      for (const c of cells) {
        if (!c) continue;
        const overdue = c.items.some((t) => getDisplayStatus(t, settings.overdueAfterDays) === "overdue");
        c.status = c.unpaid === 0 ? "paid" : overdue ? "overdue" : c.paid > 0 ? "partial" : "pending";
      }
    }
    // Every active retainer client gets a row, even before anything is recorded.
    const list: { key: string; client?: Client; name: string; cells: (Cell | null)[] }[] = [];
    for (const c of clients) {
      const cells = byClient.get(c.id);
      if (!cells && !(c.active && c.type === "retainer")) continue;
      list.push({ key: c.id, client: c, name: c.name, cells: cells ?? Array.from({ length: 12 }, () => null) });
    }
    const none = byClient.get("_none");
    if (none) list.push({ key: "_none", name: "Other income", cells: none });
    const typeRank = { retainer: 0, project: 1, consultation: 2 } as const;
    return list.sort(
      (a, b) =>
        (a.client ? typeRank[a.client.type] : 9) - (b.client ? typeRank[b.client.type] : 9) || a.name.localeCompare(b.name),
    );
  }, [transactions, clients, settings.overdueAfterDays, year]);

  const monthTotals = Array.from({ length: 12 }, (_, m) =>
    rows.reduce((acc, r) => ({ paid: acc.paid + (r.cells[m]?.paid ?? 0), unpaid: acc.unpaid + (r.cells[m]?.unpaid ?? 0) }), { paid: 0, unpaid: 0 }),
  );
  const grand = monthTotals.reduce((a, m) => ({ paid: a.paid + m.paid, unpaid: a.unpaid + m.unpaid }), { paid: 0, unpaid: 0 });
  const highlight = chosenYear !== null && selectedMonth ? selectedMonth - 1 : -1;
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, bring the chosen month into view.
  useEffect(() => {
    const el = scroller.current;
    const th = el?.querySelector<HTMLElement>(`[data-month="${highlight}"]`);
    const sticky = el?.querySelector<HTMLElement>("th")?.offsetWidth ?? 0;
    // Keep the chosen month just right of the client names, with two earlier months visible.
    if (el && th) el.scrollLeft = Math.max(0, th.offsetLeft - sticky - th.offsetWidth * 2);
  }, [highlight, rows.length]);

  const onCell = (row: (typeof rows)[number], m: number) => {
    const cell = row.cells[m];
    if (cell && cell.unpaid > 0) return openReceivePayment(row.client?.id);
    if (cell) return navigate(row.client ? `/clients/${row.client.id}` : "/transactions");
    const c = row.client;
    openTransactionModal(undefined, {
      type: "income",
      status: "pending",
      clientId: c?.id,
      date: `${year}-${pad(m + 1)}-01`,
      amount: c?.retainerAmount,
      category: c?.type === "retainer" ? "Retainer" : c?.type === "consultation" ? "Consultation" : "Client Payment",
      description: c?.type === "retainer" ? `${c.name} — monthly retainer (${MONTH_NAMES[m]})` : undefined,
    });
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-wrap gap-y-3">
        <div>
          <CardTitle>Who has paid — {year}</CardTitle>
          <CardDescription>
            Money in from each client, month by month. Click a cell to record or view it.
            {chosenYear === null && " (Showing this year — pick a year above to change.)"}
          </CardDescription>
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] font-semibold">
          {(Object.keys(STYLE) as CellStatus[]).map((k) => {
            const S = STYLE[k];
            return (
              <li key={k} className="flex items-center gap-1.5">
                <span className={cn("grid size-4 place-items-center rounded", S.cls)}>
                  <S.icon className="size-2.5" />
                </span>
                <span className="text-slate-600">{S.label}</span>
              </li>
            );
          })}
          <li className="flex items-center gap-1.5">
            <span className="size-4 rounded border border-dashed border-slate-300" />
            <span className="text-slate-600">Nothing recorded</span>
          </li>
        </ul>
      </CardHeader>

      {rows.length === 0 ? (
        <p className="px-5 pb-8 text-center text-sm text-muted">No client income recorded in {year}.</p>
      ) : (
        <div ref={scroller} className="overflow-x-auto pb-1">
          <table className="w-full min-w-[860px] sm:min-w-[980px] border-separate border-spacing-0 text-xs">
            <thead>
              <tr className="text-[11px] font-semibold text-muted">
                <th className="sticky left-0 z-10 w-[110px] bg-white py-2 pr-3 pl-5 text-left font-semibold sm:w-[170px]">Client</th>
                {MONTH_NAMES.map((m, i) => (
                  <th key={m} data-month={i} className={cn("px-0.5 py-2 text-center font-semibold", i === highlight && "text-brand-700")}>
                    <span className={cn("rounded-md px-1.5 py-0.5", i === highlight && "bg-brand-100")}>{m.slice(0, 3)}</span>
                  </th>
                ))}
                <th className="px-2 py-2 text-right font-semibold text-emerald-700">Received</th>
                <th className="py-2 pr-5 pl-2 text-right font-semibold text-orange-700">Unpaid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const paid = r.cells.reduce((s, c) => s + (c?.paid ?? 0), 0);
                const unpaid = r.cells.reduce((s, c) => s + (c?.unpaid ?? 0), 0);
                return (
                  <tr key={r.key}>
                    <td className="sticky left-0 z-10 max-w-[110px] truncate sm:max-w-[170px] border-t border-line bg-white py-1.5 pr-3 pl-5 text-[13px] font-semibold text-ink">
                      {r.client ? (
                        <button onClick={() => navigate(`/clients/${r.client!.id}`)} className="truncate hover:text-brand-700 hover:underline">
                          {r.name}
                        </button>
                      ) : (
                        r.name
                      )}
                    </td>
                    {r.cells.map((c, m) => {
                      const S = c ? STYLE[c.status] : null;
                      const title = c
                        ? `${MONTH_NAMES[m]}: ${STYLE[c.status].label}\n` +
                          c.items.map((t) => `• ${t.description} — ${formatLKR(t.amount)} (${t.status === "paid" ? "paid" : "unpaid"})`).join("\n")
                        : `${MONTH_NAMES[m]}: nothing recorded — click to add`;
                      return (
                        <td key={m} className={cn("border-t border-line px-0.5 py-1.5", m === highlight && "bg-brand-50/60")}>
                          <button
                            onClick={() => onCell(r, m)}
                            title={title}
                            aria-label={title}
                            className={cn(
                              "flex h-10 w-full flex-col items-center justify-center rounded-lg leading-tight transition-colors",
                              S ? S.cls : "border border-dashed border-slate-200 text-slate-300 hover:border-brand-300 hover:text-brand-500",
                            )}
                          >
                            {c && S ? (
                              <>
                                <S.icon className="size-3" />
                                <span className="tabular text-[11px] font-bold">{short(c.unpaid > 0 ? c.unpaid : c.paid)}</span>
                              </>
                            ) : (
                              "—"
                            )}
                          </button>
                        </td>
                      );
                    })}
                    <td className="tabular border-t border-line px-2 py-1.5 text-right font-semibold text-emerald-700">{paid ? short(paid) : "—"}</td>
                    <td className="tabular border-t border-line py-1.5 pr-5 pl-2 text-right font-semibold text-orange-700">{unpaid ? short(unpaid) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="text-[11px] font-semibold">
                <td className="sticky left-0 z-10 border-t-2 border-line bg-white py-2 pr-3 pl-5 text-muted">Month total</td>
                {monthTotals.map((t, m) => (
                  <td key={m} className={cn("tabular border-t-2 border-line px-0.5 py-2 text-center leading-tight", m === highlight && "bg-brand-50/60")}>
                    <span className="block text-emerald-700">{t.paid ? short(t.paid) : "—"}</span>
                    {t.unpaid > 0 && <span className="block text-orange-700">{short(t.unpaid)}</span>}
                  </td>
                ))}
                <td className="tabular border-t-2 border-line px-2 py-2 text-right text-emerald-700">{short(grand.paid)}</td>
                <td className="tabular border-t-2 border-line py-2 pr-5 pl-2 text-right text-orange-700">{grand.unpaid ? short(grand.unpaid) : "—"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}
