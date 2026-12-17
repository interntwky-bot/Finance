import { today } from "@/lib/dates";
import type { Client, FinanceSettings, Transaction } from "@/types";
import { CLIENTS_2026, INCOME_2026, INCOME_SOURCE } from "./income2026";

export const DEFAULT_SETTINGS: FinanceSettings = {
  // Placeholder — set the real monthly budget in Settings.
  monthlyBudget: 450_000,
  // Balance before the first record in the 2026 income sheet. Set in Settings.
  openingBalance: 0,
  overdueAfterDays: 14,
};

/** TWKY's clients from the 2026 income sheet. */
export function buildInitialClients(): Client[] {
  const now = new Date().toISOString();
  return CLIENTS_2026.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    retainerAmount: c.retainerAmount ?? undefined,
    active: true,
    createdAt: now,
    updatedAt: now,
  }));
}

/**
 * Starting dataset: TWKY's real 2026 income records from the Google Sheet
 * (see scripts/income2026.py). Expenses are not in the sheet yet.
 */
export function buildInitialTransactions(): Transaction[] {
  const now = new Date().toISOString();
  return INCOME_2026.map((r) => {
    const date = r.date ?? today();
    return {
      id: r.id,
      type: "income",
      description: r.description,
      amount: r.amount,
      category: r.category,
      date,
      status: r.status,
      notes: r.notes ?? undefined,
      clientId: r.clientId,
      paidDate: r.status === "paid" ? date : undefined,
      recordedBy: INCOME_SOURCE,
      createdAt: now,
      updatedAt: now,
    };
  });
}
