import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { PAYMENT_METHODS } from "@/data/payments";
import { formatDate, today } from "@/lib/dates";
import { formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import type { PaymentMethod, Transaction } from "@/types";

/** Marks a pending item as paid/received with date, method and reference. */
export function RecordPaymentDialog({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  const { markAsPaid, clientsById } = useFinance();
  const { toast } = useUI();
  const [paidDate, setPaidDate] = useState(today());
  const [method, setMethod] = useState<PaymentMethod | "">("bank_transfer");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (tx) {
      setPaidDate(today());
      setMethod("bank_transfer");
      setReference("");
    }
  }, [tx]);

  const income = tx?.type === "income";
  const client = tx?.clientId ? clientsById.get(tx.clientId) : undefined;

  const save = async () => {
    if (!tx || !paidDate) return;
    setSaving(true);
    try {
      await markAsPaid(tx.id, { paidDate, paymentMethod: method || undefined, paymentReference: reference.trim() || undefined });
      toast(income ? "Payment received" : "Payment recorded");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={!!tx}
      onClose={onClose}
      className="sm:max-w-md"
      title={income ? "Record Payment Received" : "Record Payment Made"}
      initialFocusSelector="#pay-date"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !paidDate}>
            {saving ? "Saving…" : income ? "Mark as Received" : "Mark as Paid"}
          </Button>
        </>
      }
    >
      {tx && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-slate-50/70 p-3.5">
            <p className="text-sm font-semibold text-ink">{tx.description}</p>
            <p className="mt-0.5 text-xs text-muted">
              {client ? `${client.name} · ` : ""}
              {income ? "Due" : "Dated"} {formatDate(tx.date)}
            </p>
            <p className={`tabular mt-2 text-lg font-bold ${income ? "text-emerald-700" : "text-ink"}`}>{formatLKR(tx.amount)}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="pay-date">{income ? "Received on" : "Paid on"}</Label>
              <Input id="pay-date" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="pay-method">Method</Label>
              <Select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | "")}>
                <option value="">Not specified</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="pay-ref">Reference (optional)</Label>
              <Input
                id="pay-ref"
                placeholder="Cheque no., bank txn ID, receipt no.…"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={80}
              />
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
