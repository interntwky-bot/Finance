export type TransactionType = "expense" | "income";

/** Stored status. "overdue" is derived (see getDisplayStatus). */
export type PaymentStatus = "paid" | "pending";
export type DisplayStatus = "paid" | "pending" | "overdue";

/**
 * Expenses only.
 * - internal: running TWKY itself (rent, software, salaries, own marketing)
 * - external: spent on behalf of a client / project (always linked to a client)
 */
export type ExpenseScope = "internal" | "external";

export type PaymentMethod = "bank_transfer" | "cash" | "cheque" | "card" | "online";

export interface Receipt {
  name: string;
  mimeType: string;
  size: number;
  /**
   * Displayable URL. A base64 data URL for a new upload or in offline mode;
   * a short-lived signed URL when the file lives in Supabase Storage.
   */
  url: string;
  /** Object path in the Supabase "receipts" bucket, once uploaded. */
  path?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  description: string;
  amount: number;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  status: PaymentStatus;
  notes?: string;
  receipt?: Receipt;
  /** Client this income came from, or this external expense was for. */
  clientId?: string;
  /** Expenses only; income has no scope. */
  expenseScope?: ExpenseScope;
  /** Payment details, filled when status becomes "paid". */
  paidDate?: string;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type TransactionInput = Omit<Transaction, "id" | "createdAt" | "updatedAt">;

export type ClientType = "retainer" | "project" | "consultation";

export interface Client {
  id: string;
  name: string;
  type: ClientType;
  /** Expected monthly amount for retainer clients. */
  retainerAmount?: number;
  contactName?: string;
  email?: string;
  phone?: string;
  notes?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ClientInput = Omit<Client, "id" | "createdAt" | "updatedAt">;

export interface FinanceSettings {
  monthlyBudget: number;
  openingBalance: number;
  /** Unpaid items older than this many days are flagged as overdue. */
  overdueAfterDays: number;
  selectedPlan?: "custom" | "saas";
}


