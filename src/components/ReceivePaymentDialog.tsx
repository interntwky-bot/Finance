import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { ClientSelect } from "@/components/ClientSelect";
import { categoriesFor } from "@/data/categories";
import { PAYMENT_METHODS } from "@/data/payments";
import { formatDate, formatMonthYear, today } from "@/lib/dates";
import { getDisplayStatus } from "@/lib/finance";
import { cn, formatLKR } from "@/lib/utils";
import { useAuth } from "@/store/AuthContext";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import { usePeriod } from "@/store/PeriodContext";
import type { Client, PaymentMethod } from "@/types";

const NEW = "__new__";

function defaultCategory(c?: Client) {
  if (c?.type === "retainer") return "Retainer";
  if (c?.type === "consultation") return "Consultation";
  return c ? "Client Payment" : "Other Income";
}
function defaultDescription(c: Client | undefined, date: string) {
  if (!c) return "";
  if (c.type === "retainer") return `${c.name} — monthly retainer (${formatMonthYear(date).split(" ")[0]})`;
  if (c.type === "consultation") return `Consultation — ${c.name}`;
  return `${c.name} — payment`;
}

/**
 * One place for "a client paid us": pick the client, then either settle something
 * they already owe (full or part payment) or record a brand-new payment.
 */
export function ReceivePaymentDialog() {
  const { receiveClientId, closeReceivePayment, toast } = useUI();
  const { transactions, clientsById, settings, addTransaction, updateTransaction, markAsPaid } = useFinance();
  const { user } = useAuth();
  const period = usePeriod();
  const open = receiveClientId !== null;

  const [clientId, setClientId] = useState("");
  const [choice, setChoice] = useState<string>(NEW);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Client Payment");
  const [paidDate, setPaidDate] = useState(today());
  const [method, setMethod] = useState<PaymentMethod | "">("bank_transfer");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const client = clientId ? clientsById.get(clientId) : undefined;
  const owed = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income" && t.status !== "paid" && (clientId ? t.clientId === clientId : !t.clientId))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [transactions, clientId],
  );
  const selected = owed.find((t) => t.id === choice);

  // Fill sensible defaults whenever the dialog opens or the client / choice changes.
  const pickClient = (id: string) => {
    setClientId(id);
    setError(undefined);
    const c = id ? clientsById.get(id) : undefined;
    const due = transactions
      .filter((t) => t.type === "income" && t.status !== "paid" && (id ? t.clientId === id : !t.clientId))
      .sort((a, b) => a.date.localeCompare(b.date));
    const first = due[0];
    setChoice(first ? first.id : NEW);
    setAmount(first ? String(first.amount) : c?.retainerAmount ? String(c.retainerAmount) : "");
    setDescription(defaultDescription(c, period.defaultDate()));
    setCategory(defaultCategory(c));
  };

  useEffect(() => {
    if (!open) return;
    setPaidDate(period.defaultDate());
    setMethod("bank_transfer");
    setReference("");
    setSaving(false);
    pickClient(receiveClientId ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, receiveClientId]);

  const choose = (id: string) => {
    setChoice(id);
    setError(undefined);
    const t = owed.find((x) => x.id === id);
    setAmount(t ? String(t.amount) : client?.retainerAmount ? String(client.retainerAmount) : "");
  };

  const value = Number(amount);
  const partial = selected && value > 0 && value < selected.amount;

  const save = async () => {
    setError(undefined);
    if (!(value > 0)) return setError("Enter the amount received.");
    if (!paidDate) return setError("Choose the date it was received.");
    const details = { paidDate, paymentMethod: method || undefined, paymentReference: reference.trim() || undefined };
    setSaving(true);
    try {
      if (selected) {
        if (value > selected.amount) {
          throw new Error(`That’s more than the ${formatLKR(selected.amount)} due. Record the extra as a new payment.`);
        }
        if (partial) {
          // Part payment: this item becomes the paid part, and the rest stays owed.
          await updateTransaction(selected.id, { amount: value });
          await markAsPaid(selected.id, details);
          await addTransaction({
            type: "income",
            description: `${selected.description.replace(/ \(balance\)$/, "")} (balance)`,
            amount: selected.amount - value,
            category: selected.category,
            date: selected.date,
            status: "pending",
            clientId: selected.clientId,
            notes: `Balance after a part payment of ${formatLKR(value)} on ${formatDate(paidDate)}.`,
            recordedBy: user.name,
          });
          toast(`Received ${formatLKR(value)} — ${formatLKR(selected.amount - value)} still to come`);
        } else {
          await markAsPaid(selected.id, details);
          toast(`Payment received — ${formatLKR(value)}`);
        }
      } else {
        if (!description.trim()) throw new Error("Say what the payment was for.");
        await addTransaction({
          type: "income",
          description: description.trim(),
          amount: value,
          category,
          date: paidDate,
          status: "paid",
          clientId: clientId || undefined,
          ...details,
          recordedBy: user.name,
        });
        toast(`Payment received — ${formatLKR(value)}`);
      }
      closeReceivePayment();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={closeReceivePayment}
      title="Payment received"
      description="A client paid TWKY. Settle something they owe, or record a new payment."
      initialFocusSelector={receiveClientId ? "#rp-amount" : "#rp-client"}
      footer={
        <>
          <Button variant="outline" onClick={closeReceivePayment}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            <CheckCircle2 /> {saving ? "Saving…" : "Save payment"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="rp-client">1. Who paid?</Label>
          <ClientSelect id="rp-client" value={clientId} onChange={pickClient} allowNone noneLabel="No client / other income" />
        </div>

        <div>
          <p className="mb-1.5 text-xs font-semibold text-slate-600">2. What is it for?</p>
          <div className="space-y-2" role="radiogroup" aria-label="What the payment is for">
            {owed.map((t) => {
              const overdue = getDisplayStatus(t, settings.overdueAfterDays) === "overdue";
              const active = choice === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose(t.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                    active ? "border-brand-400 bg-brand-50 ring-2 ring-brand-100" : "border-line hover:bg-slate-50",
                  )}
                >
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border-2", active ? "border-brand-600" : "border-slate-300")}>
                    {active && <span className="size-1.5 rounded-full bg-brand-600" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">{t.description}</span>
                    <span className={cn("block text-xs", overdue ? "font-semibold text-red-600" : "text-muted")}>
                      {overdue && <AlertTriangle className="mr-1 inline size-3 -translate-y-px" />}
                      {overdue ? "Overdue" : "Due"} · {formatDate(t.date)}
                    </span>
                  </span>
                  <span className="tabular text-[13px] font-bold text-ink">{formatLKR(t.amount)}</span>
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={choice === NEW}
              onClick={() => choose(NEW)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border border-dashed px-3 py-2.5 text-left text-[13px] font-semibold transition-colors",
                choice === NEW ? "border-brand-400 bg-brand-50 text-brand-700 ring-2 ring-brand-100" : "border-line text-slate-600 hover:bg-slate-50",
              )}
            >
              <Plus className="size-4" /> A new payment{owed.length ? " (not on this list)" : ""}
            </button>
            {owed.length === 0 && (
              <p className="text-xs text-muted">{client ? `${client.name} doesn’t owe anything right now.` : "Nothing is waiting to be received."}</p>
            )}
          </div>
        </div>

        {choice === NEW && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="rp-desc">Description</Label>
              <Input id="rp-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Website project — payment 1" maxLength={120} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="rp-cat">Category</Label>
              <Select id="rp-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categoriesFor("income").map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rp-amount">3. Amount received (LKR)</Label>
            <Input id="rp-amount" type="number" inputMode="decimal" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            {partial && selected && (
              <p className="mt-1 text-[11px] font-medium text-orange-700">
                Part payment — {formatLKR(selected.amount - value)} will stay as still to receive.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="rp-date">Received on</Label>
            <Input id="rp-date" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="rp-method">Method</Label>
            <Select id="rp-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | "")}>
              <option value="">Not specified</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="rp-ref">Reference (optional)</Label>
            <Input id="rp-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Cheque no., bank txn ID…" maxLength={80} />
          </div>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </div>
    </Dialog>
  );
}
