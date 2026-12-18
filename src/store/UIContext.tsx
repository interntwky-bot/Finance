import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Transaction, TransactionInput } from "@/types";

export type TransactionDraft = Partial<
  Pick<TransactionInput, "type" | "amount" | "category" | "description" | "status" | "date" | "clientId" | "expenseScope">
>;
interface ModalState {
  open: boolean;
  editing?: Transaction;
  draft?: TransactionDraft;
}

type ToastTone = "success" | "error";
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface UIContextValue {
  /** Opens the add/edit transaction modal. Pass a transaction to edit it, or a draft to prefill a new one. */
  openTransactionModal(tx?: Transaction, draft?: TransactionDraft): void;
  closeTransactionModal(): void;
  modalState: ModalState;
  /** Opens the receipt viewer / uploader for a transaction. */
  openReceipt(tx: Transaction): void;
  closeReceipt(): void;
  receiptTxId: string | null;
  toast(message: string, tone?: ToastTone): void;
  /** Opens "Payment received". Pass a client to start with that client selected. */
  openReceivePayment(clientId?: string): void;
  closeReceivePayment(): void;
  /** null = closed; "" = open with no client chosen yet. */
  receiveClientId: string | null;
  openNewClient(): void;
  closeNewClient(): void;
  newClientOpen: boolean;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [modalState, setModalState] = useState<ModalState>({ open: false });
  const [receiptTxId, setReceiptTxId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [receiveClientId, setReceiveClientId] = useState<string | null>(null);
  const [newClientOpen, setNewClientOpen] = useState(false);
  const counter = useRef(0);

  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    const id = ++counter.current;
    setToasts((t) => [...t, { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const value = useMemo<UIContextValue>(
    () => ({
      modalState,
      openTransactionModal: (tx, draft) => setModalState({ open: true, editing: tx, draft }),
      closeTransactionModal: () => setModalState({ open: false }),
      receiptTxId,
      openReceipt: (tx) => setReceiptTxId(tx.id),
      closeReceipt: () => setReceiptTxId(null),
      toast,
      receiveClientId,
      openReceivePayment: (clientId) => setReceiveClientId(clientId ?? ""),
      closeReceivePayment: () => setReceiveClientId(null),
      newClientOpen,
      openNewClient: () => setNewClientOpen(true),
      closeNewClient: () => setNewClientOpen(false),
    }),
    [modalState, receiptTxId, toast, receiveClientId, newClientOpen],
  );

  return (
    <UIContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:items-end"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-center gap-2.5 rounded-xl border bg-white py-2.5 pl-3 pr-2 text-sm font-medium shadow-pop",
              t.tone === "success" ? "border-emerald-100" : "border-red-100",
            )}
          >
            {t.tone === "success" ? (
              <CheckCircle2 className="size-4 text-emerald-600" />
            ) : (
              <AlertCircle className="size-4 text-red-600" />
            )}
            <span className="text-ink">{t.message}</span>
            <button
              onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
              className="ml-1 rounded-md p-1 text-muted hover:bg-slate-100"
              aria-label="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside <UIProvider>");
  return ctx;
}
