import { paymentMethodLabel } from "@/data/payments";
import type { Transaction } from "@/types";

function esc(v: string | number | undefined) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(txs: Transaction[], clientName: (id?: string) => string | undefined = () => undefined) {
  const header = [
    "Date",
    "Type",
    "Expense Scope",
    "Client",
    "Description",
    "Category",
    "Status",
    "Amount (LKR)",
    "Paid / Received On",
    "Payment Method",
    "Payment Reference",
    "Recorded By",
    "Notes",
    "Receipt",
  ];
  const rows = txs.map((t) =>
    [
      t.date,
      t.type,
      t.type === "expense" ? (t.expenseScope ?? "internal") : "",
      clientName(t.clientId),
      t.description,
      t.category,
      t.status,
      t.amount.toFixed(2),
      t.paidDate,
      paymentMethodLabel(t.paymentMethod),
      t.paymentReference,
      t.recordedBy,
      t.notes,
      t.receipt?.name,
    ]
      .map(esc)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function downloadFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(
  txs: Transaction[],
  name = `twky-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
  clientName?: (id?: string) => string | undefined,
) {
  downloadFile(name, "﻿" + toCsv(txs, clientName), "text/csv;charset=utf-8");
}

/** Generic table → CSV download (first row is the header). */
export function downloadTableCsv(name: string, rows: (string | number | undefined)[][]) {
  downloadFile(name, "﻿" + rows.map((r) => r.map(esc).join(",")).join("\n"), "text/csv;charset=utf-8");
}
