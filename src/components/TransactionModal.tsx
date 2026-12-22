import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { ReceiptField } from "@/components/ReceiptField";
import { ClientSelect } from "@/components/ClientSelect";
import { categoriesFor } from "@/data/categories";
import { PAYMENT_METHODS } from "@/data/payments";
import { useAuth } from "@/store/AuthContext";
import { today } from "@/lib/dates";
import { useFinance } from "@/store/FinanceContext";
import { useUI, type TransactionDraft } from "@/store/UIContext";
import { usePeriod } from "@/store/PeriodContext";
import type { ExpenseScope, PaymentMethod, PaymentStatus, Receipt, Transaction, TransactionType } from "@/types";

interface FormState {
  type: TransactionType;
  scope: ExpenseScope;
  clientId: string;
  amount: string;
  category: string;
  date: string;
  status: PaymentStatus;
  description: string;
  notes: string;
  receipt?: Receipt;
  paidDate: string;
  paymentMethod: PaymentMethod | "";
  paymentReference: string;
}

type Errors = Partial<Record<"amount" | "description" | "date" | "category" | "clientId" | "paidDate", string>>;

function initialState(tx?: Transaction, draft?: TransactionDraft, defaultDate = today()): FormState {
  if (tx) {
    return {
      type: tx.type,
      scope: tx.expenseScope ?? "internal",
      clientId: tx.clientId ?? "",
      amount: String(tx.amount),
      category: tx.category,
      date: tx.date,
      status: tx.status,
      description: tx.description,
      notes: tx.notes ?? "",
      receipt: tx.receipt,
      paidDate: tx.paidDate ?? (tx.status === "paid" ? tx.date : today()),
      paymentMethod: tx.paymentMethod ?? "",
      paymentReference: tx.paymentReference ?? "",
    };
  }
  const type = draft?.type ?? "expense";
  return {
    type,
    scope: draft?.expenseScope ?? (draft?.clientId && type === "expense" ? "external" : "internal"),
    clientId: draft?.clientId ?? "",
    amount: draft?.amount ? String(draft.amount) : "",
    category: draft?.category ?? categoriesFor(type)[0]!.name,
    date: draft?.date ?? defaultDate,
    status: draft?.status ?? "paid",
    description: draft?.description ?? "",
    notes: "",
    paidDate: draft?.date ?? defaultDate,
    paymentMethod: "",
    paymentReference: "",
  };
}

export function TransactionModal() {
  const period = usePeriod();
  const { modalState, closeTransactionModal, toast } = useUI();
  const { addTransaction, updateTransaction } = useFinance();
  const { user } = useAuth();
  const { editing, draft } = modalState;
  const [form, setForm] = useState<FormState>(() => initialState(editing, draft, period.defaultDate()));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Reset whenever the modal opens (for add or for a different transaction).
  useEffect(() => {
    if (modalState.open) {
      setForm(initialState(editing, draft, period.defaultDate()));
      setErrors({});
    }
  }, [modalState.open, editing, draft]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (key in errors) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const setType = (type: TransactionType) => {
    setForm((f) => {
      const valid = categoriesFor(type).some((c) => c.name === f.category);
      return { ...f, type, category: valid ? f.category : categoriesFor(type)[0]!.name };
    });
    setErrors((e) => ({ ...e, clientId: undefined }));
  };

  const isExpense = form.type === "expense";
  const needsClient = isExpense && form.scope === "external";
  const showClient = !isExpense || needsClient;

  const validate = (): Errors => {
    const e: Errors = {};
    const amount = Number(form.amount.replace(/,/g, ""));
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) e.amount = "Enter an amount greater than 0";
    if (!form.description.trim()) e.description = "Add a short description";
    if (!form.date) e.date = "Pick a date";
    if (!form.category) e.category = "Choose a category";
    if (needsClient && !form.clientId) e.clientId = "External expenses must be linked to a client";
    if (form.status === "paid" && !form.paidDate) e.paidDate = "Pick the payment date";
    return e;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;

    const paid = form.status === "paid";
    const payload = {
      type: form.type,
      amount: Math.round(Number(form.amount.replace(/,/g, "")) * 100) / 100,
      category: form.category,
      date: form.date,
      status: form.status,
      description: form.description.trim(),
      notes: form.notes.trim() || undefined,
      receipt: form.receipt,
      expenseScope: isExpense ? form.scope : undefined,
      clientId: showClient ? form.clientId || undefined : undefined,
      paidDate: paid ? form.paidDate : undefined,
      paymentMethod: paid ? form.paymentMethod || undefined : undefined,
      paymentReference: paid ? form.paymentReference.trim() || undefined : undefined,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateTransaction(editing.id, payload);
        toast("Transaction updated");
      } else {
        await addTransaction({ ...payload, recordedBy: user.name });
        toast(form.type === "income" ? "Income recorded" : "Expense logged");
      }
      closeTransactionModal();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const categories = categoriesFor(form.type);

  return (
    <Dialog
      open={modalState.open}
      onClose={closeTransactionModal}
      className="sm:max-w-[640px]"
      title={editing ? "Edit Transaction" : "Log Expense / Record"}
      description={editing ? "Update the details below and save." : "Record a new expense or income in a few seconds."}
      initialFocusSelector="#tx-amount"
      footer={
        <>
          <Button variant="outline" onClick={closeTransactionModal}>
            Cancel
          </Button>
          <Button type="submit" form="tx-form" disabled={saving}>
            {saving ? "Saving…" : "Save Transaction"}
          </Button>
        </>
      }
    >
      <form id="tx-form" onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
        <div>
          <Label>Transaction Type</Label>
          <Segmented
            name="Transaction type"
            value={form.type}
            onChange={setType}
            options={[
              { value: "expense", label: "Expense", activeClass: "bg-white text-brand-700 shadow-sm" },
              { value: "income", label: "Income", activeClass: "bg-white text-emerald-700 shadow-sm" },
            ]}
          />
        </div>

        <div>
          <Label htmlFor="tx-amount">Amount (LKR)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-semibold text-muted">
              LKR
            </span>
            <Input
              id="tx-amount"
              inputMode="decimal"
              placeholder="0.00"
              autoComplete="off"
              value={form.amount}
              onChange={(e) => set("amount", e.target.value.replace(/[^\d.,]/g, ""))}
              aria-invalid={!!errors.amount}
              className="tabular pl-12 font-semibold"
            />
          </div>
          <FieldError>{errors.amount}</FieldError>
        </div>

        {isExpense && (
          <div className={needsClient ? "" : "sm:col-span-2"}>
            <Label>Expense Type</Label>
            <Segmented
              name="Expense type"
              value={form.scope}
              onChange={(v) => set("scope", v)}
              className={needsClient ? "" : "sm:max-w-[calc(50%-0.5rem)]"}
              options={[
                { value: "internal", label: "Internal", activeClass: "bg-white text-slate-800 shadow-sm" },
                { value: "external", label: "External (client)", activeClass: "bg-white text-sky-700 shadow-sm" },
              ]}
            />
            <p className="mt-1 text-[11px] text-muted">
              {form.scope === "internal" ? "Running TWKY — rent, software, salaries, own marketing." : "Spent for a specific client or project."}
            </p>
          </div>
        )}

        {showClient && (
          <div className={isExpense ? "" : "sm:col-span-2"}>
            <Label htmlFor="tx-client">{isExpense ? "Client" : "Client (who paid)"}</Label>
            <ClientSelect
              id="tx-client"
              value={form.clientId}
              onChange={(v) => set("clientId", v)}
              allowNone={!needsClient}
              noneLabel="No client / other income"
              invalid={!!errors.clientId}
            />
            <FieldError>{errors.clientId}</FieldError>
          </div>
        )}

        <div className="sm:col-span-2">
          <Label htmlFor="tx-desc">Description</Label>
          <Input
            id="tx-desc"
            placeholder={form.type === "expense" ? "e.g. Printing for client pitch" : "e.g. Retainer — Client name"}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            aria-invalid={!!errors.description}
            maxLength={120}
          />
          <FieldError>{errors.description}</FieldError>
        </div>

        <div>
          <Label htmlFor="tx-category">Category</Label>
          <Select id="tx-category" value={form.category} onChange={(e) => set("category", e.target.value)}>
            {categories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
            {!categories.some((c) => c.name === form.category) && <option value={form.category}>{form.category}</option>}
          </Select>
          <FieldError>{errors.category}</FieldError>
        </div>

        <div>
          <Label htmlFor="tx-date">{isExpense ? "Date" : "Invoice / due date"}</Label>
          <Input id="tx-date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} aria-invalid={!!errors.date} />
          <FieldError>{errors.date}</FieldError>
        </div>

        <div className="sm:col-span-2">
          <Label>Status</Label>
          <Segmented
            name="Payment status"
            value={form.status}
            onChange={(v) => set("status", v)}
            className="sm:max-w-[calc(50%-0.5rem)]"
            options={[
              { value: "paid", label: isExpense ? "Paid" : "Received", activeClass: "bg-white text-emerald-700 shadow-sm" },
              { value: "pending", label: "Pending", activeClass: "bg-white text-orange-700 shadow-sm" },
            ]}
          />
        </div>

        {form.status === "paid" && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 sm:col-span-2 sm:grid-cols-3">
            <div>
              <Label htmlFor="tx-paid-date">{isExpense ? "Paid on" : "Received on"}</Label>
              <Input
                id="tx-paid-date"
                type="date"
                value={form.paidDate}
                onChange={(e) => set("paidDate", e.target.value)}
                aria-invalid={!!errors.paidDate}
              />
              <FieldError>{errors.paidDate}</FieldError>
            </div>
            <div>
              <Label htmlFor="tx-method">Method</Label>
              <Select id="tx-method" value={form.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value as PaymentMethod | "")}>
                <option value="">Not specified</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tx-ref">Reference</Label>
              <Input
                id="tx-ref"
                placeholder="Cheque no., txn ID…"
                value={form.paymentReference}
                onChange={(e) => set("paymentReference", e.target.value)}
                maxLength={80}
              />
            </div>
          </div>
        )}

        <div className="sm:col-span-2">
          <Label htmlFor="tx-notes">Notes</Label>
          <Textarea
            id="tx-notes"
            rows={2}
            placeholder="Optional — invoice number, vendor, who approved…"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            maxLength={500}
          />
        </div>

        <div className="sm:col-span-2">
          <Label>Receipt</Label>
          <ReceiptField value={form.receipt} onChange={(r) => set("receipt", r)} />
        </div>
      </form>
    </Dialog>
  );
}
