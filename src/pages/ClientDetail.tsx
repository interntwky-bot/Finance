import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Archive, ArchiveRestore, ArrowLeft, CheckCircle2, FileText, Mail, Pencil, Phone, Plus, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/input";
import { ClientModal } from "@/components/ClientModal";
import { ClientTypeBadge } from "@/components/ClientTypeBadge";
import { RecordPaymentDialog } from "@/components/RecordPaymentDialog";
import { TransactionTable } from "@/components/TransactionTable";
import { formatDate, today } from "@/lib/dates";
import { retainerMonths, summarizeClient } from "@/lib/finance";
import { cn, formatLKR, initials } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import type { Transaction } from "@/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Tab = "all" | "income" | "external" | "pending";

export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { clientsById, transactions, settings, updateClient, deleteClient } = useFinance();
  const { openTransactionModal, openReceivePayment, toast } = useUI();
  const client = id ? clientsById.get(id) : undefined;

  const [tab, setTab] = useState<Tab>("all");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paying, setPaying] = useState<Transaction | null>(null);

  const mine = useMemo(() => transactions.filter((t) => t.clientId === id), [transactions, id]);
  const years = useMemo(() => {
    const ys = new Set<number>([Number(today().slice(0, 4))]);
    for (const t of mine) if (t.category === "Retainer") ys.add(Number(t.date.slice(0, 4)));
    return [...ys].sort((a, b) => b - a);
  }, [mine]);
  const [year, setYear] = useState(() => Number(today().slice(0, 4)));

  if (!client) {
    return (
      <div className="py-24 text-center">
        <p className="text-sm font-semibold">Client not found</p>
        <Link to="/clients" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
          Back to clients
        </Link>
      </div>
    );
  }

  const s = summarizeClient(client.id, transactions, settings.overdueAfterDays);
  const cells = retainerMonths(client, transactions, year, settings.overdueAfterDays);
  const showRetainer = client.type === "retainer" || cells.some(Boolean);
  const pendingItems = mine.filter((t) => t.status !== "paid");

  const tabbed = mine.filter((t) =>
    tab === "income" ? t.type === "income" : tab === "external" ? t.type === "expense" : tab === "pending" ? t.status !== "paid" : true,
  );

  const counts = {
    all: mine.length,
    income: mine.filter((t) => t.type === "income").length,
    external: mine.filter((t) => t.type === "expense").length,
    pending: pendingItems.length,
  };

  const onCell = (m: number) => {
    const cell = cells[m];
    if (cell) {
      const tx = transactions.find((t) => t.id === cell.ids[0]);
      if (!tx) return;
      if (tx.status !== "paid") setPaying(tx);
      else openTransactionModal(tx);
      return;
    }
    openTransactionModal(undefined, {
      type: "income",
      clientId: client.id,
      category: "Retainer",
      amount: client.retainerAmount,
      description: `${client.name} — monthly retainer (${MONTHS_LONG[m]})`,
      date: `${year}-${String(m + 1).padStart(2, "0")}-01`,
      status: "pending",
    });
  };

  return (
    <div className="space-y-5">
      <Link to="/clients" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> All clients
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-100 text-lg font-bold text-brand-700">{initials(client.name)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{client.name}</h1>
              <ClientTypeBadge type={client.type} />
              {!client.active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Archived</span>}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {client.retainerAmount && (
                <span>
                  Retainer <span className="tabular font-semibold text-ink">{formatLKR(client.retainerAmount)}</span>/month
                </span>
              )}
              {client.contactName && (
                <span className="inline-flex items-center gap-1">
                  <User className="size-3.5" /> {client.contactName}
                </span>
              )}
              {client.email && (
                <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1 hover:text-brand-700">
                  <Mail className="size-3.5" /> {client.email}
                </a>
              )}
              {client.phone && (
                <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1 hover:text-brand-700">
                  <Phone className="size-3.5" /> {client.phone}
                </a>
              )}
              {!client.contactName && !client.email && !client.phone && (
                <button onClick={() => setEditing(true)} className="font-semibold text-brand-600 hover:underline">
                  + Add contact details
                </button>
              )}
            </div>
            {client.notes && <p className="mt-2 max-w-xl text-xs text-slate-600">{client.notes}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openReceivePayment(client.id)}>
            <CheckCircle2 /> Payment Received
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              openTransactionModal(undefined, {
                type: "income",
                clientId: client.id,
                category: client.type === "retainer" ? "Retainer" : client.type === "consultation" ? "Consultation" : "Client Payment",
                amount: client.retainerAmount,
                status: "pending",
              })
            }
          >
            <Plus /> Money to Receive
          </Button>
          <Button variant="outline" onClick={() => openTransactionModal(undefined, { type: "expense", expenseScope: "external", clientId: client.id })}>
            <Plus /> External Expense
          </Button>
          <Link
            to={`/reports/clients?client=${client.id}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-slate-300 hover:bg-slate-50"
          >
            <FileText className="size-4" /> Report
          </Link>
          <Button variant="outline" size="icon" title="Edit client" aria-label="Edit client" onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <Button
            variant="outline"
            size="icon"
            title={client.active ? "Archive client" : "Restore client"}
            aria-label={client.active ? "Archive client" : "Restore client"}
            onClick={async () => {
              try {
                await updateClient(client.id, { active: !client.active });
                toast(client.active ? "Client archived" : "Client restored");
              } catch (e) {
                toast((e as Error).message, "error");
              }
            }}
          >
            {client.active ? <Archive /> : <ArchiveRestore />}
          </Button>
          {mine.length === 0 && (
            <Button variant="outline" size="icon" title="Delete client" aria-label="Delete client" className="hover:bg-red-50 hover:text-red-600" onClick={() => setConfirmDelete(true)}>
              <Trash2 />
            </Button>
          )}
        </div>
      </div>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl bg-tile-green p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">Received</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(s.received)}</p>
          <p className="mt-1 text-xs text-slate-600">{s.lastPaymentDate ? `Last payment ${formatDate(s.lastPaymentDate)}` : "No payments yet"}</p>
        </div>
        <div className="rounded-2xl bg-tile-orange p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">Outstanding</p>
          <p className={cn("tabular mt-2 text-lg font-bold sm:text-xl", s.outstanding > 0 && "text-orange-700")}>{formatLKR(s.outstanding)}</p>
          <p className="mt-1 text-xs text-slate-600">
            {s.outstandingCount} unpaid{s.overdueCount > 0 && <span className="font-semibold text-red-600"> · {s.overdueCount} overdue</span>}
          </p>
        </div>
        <div className="rounded-2xl bg-tile-pink p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">External costs</p>
          <p className="tabular mt-2 text-lg font-bold sm:text-xl">{formatLKR(s.externalCosts)}</p>
          <p className="mt-1 text-xs text-slate-600">Spent on this client’s work</p>
        </div>
        <div className="rounded-2xl bg-tile-blue p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-600">Net from client</p>
          <p className={cn("tabular mt-2 text-lg font-bold sm:text-xl", s.net < 0 && "text-red-600")}>{formatLKR(s.net)}</p>
          <p className="mt-1 text-xs text-slate-600">Received − external costs</p>
        </div>
      </section>

      {/* Retainer tracker */}
      {showRetainer && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Retainer Tracker</CardTitle>
              <CardDescription>Click a month to record, view or settle it.</CardDescription>
            </div>
            {years.length > 1 && (
              <Select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </Select>
            )}
          </CardHeader>
          <div className="grid grid-cols-3 gap-2 px-5 pb-4 sm:grid-cols-6 xl:grid-cols-12">
            {cells.map((cell, m) => {
              const tone = !cell
                ? "border-dashed border-slate-200 bg-white text-slate-400 hover:border-brand-300 hover:text-brand-600"
                : cell.status === "paid"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : cell.status === "overdue"
                    ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
                    : "border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100";
              const label = !cell ? "—" : cell.status === "paid" ? "Received" : cell.status === "overdue" ? "Overdue" : "Pending";
              return (
                <button
                  key={m}
                  onClick={() => onCell(m)}
                  className={cn("rounded-xl border px-2 py-2.5 text-left transition-colors", tone)}
                  title={!cell ? `Add ${MONTHS_LONG[m]} retainer` : `${MONTHS_LONG[m]}: ${label}`}
                >
                  <p className="text-[11px] font-semibold opacity-80">{MONTHS[m]}</p>
                  <p className="mt-0.5 text-xs font-bold">{label}</p>
                  {cell && <p className="tabular text-[10px] opacity-75">{formatLKR(cell.amount, { compact: true }).replace("LKR ", "")}</p>}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 px-5 pb-5 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-emerald-200" /> Received</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-orange-200" /> Pending</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-red-200" /> Overdue</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded border border-dashed border-slate-300" /> No record</span>
          </div>
        </Card>
      )}

      {/* Pending callout */}
      {pendingItems.length > 0 && (
        <Card className="border-orange-200">
          <CardHeader className="pb-3">
            <div>
              <CardTitle>Awaiting Payment</CardTitle>
              <CardDescription>
                {pendingItems.length} item{pendingItems.length === 1 ? "" : "s"} · {formatLKR(pendingItems.reduce((a, t) => a + t.amount, 0))}
              </CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line border-t border-line">
            {pendingItems.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.description}</p>
                  <p className="text-xs text-muted">
                    {t.type === "income" ? "Due" : "Expense dated"} {formatDate(t.date)}
                  </p>
                </div>
                <span className="tabular text-sm font-semibold">{formatLKR(t.amount)}</span>
                <Button size="sm" variant="success" onClick={() => setPaying(t)}>
                  {t.type === "income" ? "Record Payment" : "Mark as Paid"}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Transactions */}
      <Card className="overflow-hidden">
        <CardHeader className="flex-wrap">
          <CardTitle>Transactions</CardTitle>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(
              [
                ["all", "All"],
                ["income", "Income"],
                ["external", "External expenses"],
                ["pending", "Unpaid"],
              ] as [Tab, string][]
            ).map(([v, l]) => (
              <button
                key={v}
                onClick={() => setTab(v)}
                aria-pressed={tab === v}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap",
                  tab === v ? "border-brand-600 bg-brand-600 text-snow" : "border-line bg-white text-slate-600 hover:text-brand-700",
                )}
              >
                {l}
                <span className={cn("tabular rounded-full px-1.5 text-[10px] leading-4", tab === v ? "bg-snow/20" : "bg-slate-100 text-slate-500")}>{counts[v]}</span>
              </button>
            ))}
          </div>
        </CardHeader>
        <TransactionTable transactions={tabbed} emptyTitle="Nothing here yet" emptyHint="Use “Money to Receive” or “External Expense” above." />
      </Card>

      <ClientModal open={editing} client={client} onClose={() => setEditing(false)} />
      <RecordPaymentDialog tx={paying} onClose={() => setPaying(null)} />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete client?"
        message={
          <>
            <span className="font-semibold text-ink">{client.name}</span> has no transactions and will be removed permanently.
          </>
        }
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          try {
            await deleteClient(client.id);
            toast("Client deleted");
            navigate("/clients");
          } catch (e) {
            toast((e as Error).message, "error");
          } finally {
            setConfirmDelete(false);
          }
        }}
      />
    </div>
  );
}
