import { useMemo, useState } from "react";
import { Check, Paperclip, Pencil, Receipt, Trash2, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { ScopeTag } from "@/components/ScopeTag";
import { Link } from "react-router-dom";
import { CategoryIcon, CategoryTag } from "@/components/CategoryTag";
import { formatDate, formatShortDate } from "@/lib/dates";
import { getDisplayStatus } from "@/lib/finance";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import type { Transaction } from "@/types";

interface Props {
  transactions: Transaction[];
  /** Dashboard style: icon-only actions. */
  compact?: boolean;
  /** Render category section headers with subtotals. */
  groupByCategory?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
}

export function TransactionTable({ transactions, compact, groupByCategory, emptyTitle, emptyHint }: Props) {
  const { settings, markAsPaid, deleteTransaction, clientsById } = useFinance();
  const { openTransactionModal, openReceipt, toast } = useUI();
  const [toDelete, setToDelete] = useState<Transaction | null>(null);

  const groups = useMemo(() => {
    if (!groupByCategory) return [{ key: "_all", label: "", items: transactions, total: 0 }];
    const map = new Map<string, Transaction[]>();
    for (const t of transactions) map.set(t.category, [...(map.get(t.category) ?? []), t]);
    return [...map.entries()]
      .map(([key, items]) => ({
        key,
        label: key,
        items,
        total: items.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [transactions, groupByCategory]);

  const handleMarkPaid = async (t: Transaction) => {
    try {
      await markAsPaid(t.id);
      toast(`“${t.description}” marked as paid`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  if (!transactions.length) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Inbox className="size-5" />
        </span>
        <p className="mt-3 text-sm font-semibold text-ink">{emptyTitle ?? "No transactions found"}</p>
        <p className="mt-1 max-w-xs text-xs text-muted">{emptyHint ?? "Try changing your search or filters."}</p>
      </div>
    );
  }

  const renderActions = (t: Transaction, mobile = false) => {
    const unpaid = t.status !== "paid";
    const hasReceipt = !!t.receipt;
    return (
      <div className={cn("flex items-center gap-1", mobile ? "justify-start" : "justify-end")}>
        {unpaid &&
          (compact ? (
            <Button variant="ghost" size="icon-sm" title="Mark as Paid" aria-label="Mark as Paid" onClick={() => handleMarkPaid(t)} className="text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700">
              <Check />
            </Button>
          ) : (
            <Button variant="success" size="sm" onClick={() => handleMarkPaid(t)} className="mr-1">
              <Check /> Mark as Paid
            </Button>
          ))}
        <Button variant="ghost" size="icon-sm" title="Edit" aria-label="Edit" onClick={() => openTransactionModal(t)}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          title={hasReceipt ? "View receipt" : "Add receipt"}
          aria-label={hasReceipt ? "View receipt" : "Add receipt"}
          onClick={() => openReceipt(t)}
          className={cn("relative", hasReceipt && "text-brand-600")}
        >
          {hasReceipt ? <Paperclip /> : <Receipt />}
          {hasReceipt && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-brand-500" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          title="Delete"
          aria-label="Delete"
          onClick={() => setToDelete(t)}
          className="hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 />
        </Button>
      </div>
    );
  };

  const subLine = (t: Transaction) => {
    const client = t.clientId ? clientsById.get(t.clientId) : undefined;
    return (
      <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
        {t.type === "expense" ? (
          <ScopeTag scope={t.expenseScope ?? "internal"} />
        ) : (
          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-700 uppercase">Income</span>
        )}
        {client ? (
          <Link to={`/clients/${client.id}`} className="truncate font-medium text-brand-700 hover:underline">
            {client.name}
          </Link>
        ) : (
          <span className="truncate">{t.recordedBy}</span>
        )}
      </p>
    );
  };

  /** Soft row colour + left stripe so unpaid items stand out. */
  const rowTone = (t: Transaction) => {
    const st = getDisplayStatus(t, settings.overdueAfterDays);
    return st === "overdue"
      ? "bg-red-50/70 shadow-[inset_3px_0_0_var(--color-red-500)] hover:bg-red-50"
      : st === "pending"
        ? "bg-orange-50/60 shadow-[inset_3px_0_0_var(--color-orange-400)] hover:bg-orange-50"
        : "hover:bg-slate-50/70";
  };

  const amountCell = (t: Transaction) => (
    <span className={cn("tabular font-semibold whitespace-nowrap", t.type === "income" ? "text-emerald-600" : "text-ink")}>
      {t.type === "income" ? "+" : "-"}
      {formatLKR(t.amount).replace("LKR ", "")}
    </span>
  );

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
              <th className="py-2.5 pr-3 pl-5 font-semibold">Date</th>
              <th className="px-3 py-2.5 font-semibold">Description</th>
              <th className="px-3 py-2.5 font-semibold">Category</th>
              <th className="px-3 py-2.5 font-semibold">Status</th>
              <th className="px-3 py-2.5 text-right font-semibold">Amount (LKR)</th>
              <th className="py-2.5 pr-5 pl-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.key} className="divide-y divide-line">
              {groupByCategory && (
                <tr className="bg-brand-50/40">
                  <td colSpan={4} className="py-2 pr-3 pl-5 text-xs font-semibold text-brand-800">
                    {g.label} <span className="font-medium text-muted">· {g.items.length} items</span>
                  </td>
                  <td className="tabular px-3 py-2 text-right text-xs font-semibold text-brand-800">{formatLKR(g.total)}</td>
                  <td />
                </tr>
              )}
              {g.items.map((t) => (
                <tr key={t.id} className={cn("group transition-colors", rowTone(t))}>
                  <td className="tabular py-3 pr-3 pl-5 whitespace-nowrap text-slate-600">{formatDate(t.date)}</td>
                  <td className="max-w-[320px] px-3 py-3">
                    <div className="flex items-center gap-3">
                      <CategoryIcon category={t.category} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{t.description}</p>
                        {subLine(t)}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <CategoryTag category={t.category} />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={getDisplayStatus(t, settings.overdueAfterDays)} />
                  </td>
                  <td className="px-3 py-3 text-right">{amountCell(t)}</td>
                  <td className="py-3 pr-5 pl-3">{renderActions(t)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden">
        {groups.map((g) => (
          <div key={g.key}>
            {groupByCategory && (
              <div className="flex items-center justify-between border-y border-line bg-brand-50/40 px-4 py-2 text-xs font-semibold text-brand-800">
                <span>{g.label}</span>
                <span className="tabular">{formatLKR(g.total)}</span>
              </div>
            )}
            <ul className="divide-y divide-line border-t border-line">
              {g.items.map((t) => (
                <li key={t.id} className={cn("px-4 py-3.5", rowTone(t))}>
                  <div className="flex items-start gap-3">
                    <CategoryIcon category={t.category} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 font-semibold text-ink">{t.description}</p>
                        <span className="pt-px text-right">{amountCell(t)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatShortDate(t.date)} · {t.category}
                      </p>
                      {subLine(t)}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={getDisplayStatus(t, settings.overdueAfterDays)} />
                        {renderActions(t, true)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete transaction?"
        message={
          <>
            <span className="font-semibold text-ink">{toDelete?.description}</span>{" "}
            ({toDelete && formatLKR(toDelete.amount)}) will be permanently removed. This can’t be undone.
          </>
        }
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await deleteTransaction(toDelete.id);
            toast("Transaction deleted");
          } catch (e) {
            toast((e as Error).message, "error");
          } finally {
            setToDelete(null);
          }
        }}
      />
    </>
  );
}
