import { useNavigate } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, BookOpen, CalendarClock, FileText, Plus, ReceiptText, UserPlus, type LucideIcon } from "lucide-react";
import { Popover } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useUI } from "@/store/UIContext";

export type QuickActionId = "receive" | "expense" | "invoice" | "bill" | "client" | "report";

export interface QuickAction {
  id: QuickActionId;
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Tailwind classes for the icon chip. */
  chip: string;
  run(): void;
}

/** The everyday tasks, each one click away. Used by the header "New" menu and the Guide. */
export function useQuickActions(): QuickAction[] {
  const { openReceivePayment, openTransactionModal, openNewClient } = useUI();
  const navigate = useNavigate();
  return [
    {
      id: "receive",
      label: "Payment received",
      hint: "A client paid TWKY (retainer, project or consultation)",
      icon: ArrowDownLeft,
      chip: "bg-emerald-50 text-emerald-600",
      run: () => openReceivePayment(),
    },
    {
      id: "expense",
      label: "Expense paid",
      hint: "Money TWKY spent — running costs or for a client",
      icon: ArrowUpRight,
      chip: "bg-red-50 text-red-600",
      run: () => openTransactionModal(undefined, { type: "expense", status: "paid" }),
    },
    {
      id: "invoice",
      label: "Money to receive",
      hint: "An invoice or amount a client still has to pay",
      icon: FileText,
      chip: "bg-orange-50 text-orange-600",
      run: () => openTransactionModal(undefined, { type: "income", status: "pending" }),
    },
    {
      id: "bill",
      label: "Bill to pay later",
      hint: "Something TWKY owes but hasn’t paid yet",
      icon: CalendarClock,
      chip: "bg-amber-50 text-amber-600",
      run: () => openTransactionModal(undefined, { type: "expense", status: "pending" }),
    },
    {
      id: "client",
      label: "New client",
      hint: "Add a retainer, project or consultation client",
      icon: UserPlus,
      chip: "bg-brand-50 text-brand-600",
      run: () => openNewClient(),
    },
    {
      id: "report",
      label: "Client report",
      hint: "Statement for one client or all clients — print or CSV",
      icon: ReceiptText,
      chip: "bg-slate-100 text-slate-600",
      run: () => navigate("/reports/clients"),
    },
  ];
}

export function QuickActionItem({ action, onDone }: { action: QuickAction; onDone?: () => void }) {
  return (
    <button
      onClick={() => {
        onDone?.();
        action.run();
      }}
      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50"
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", action.chip)}>
        <action.icon className="size-[18px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink">{action.label}</span>
        <span className="block text-[11px] leading-snug text-muted">{action.hint}</span>
      </span>
    </button>
  );
}

/** Header "New" button: every everyday task in one menu. */
export function NewMenu() {
  const actions = useQuickActions();
  const navigate = useNavigate();
  return (
    <Popover
      align="start"
      className="w-80 max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto"
      trigger={({ toggle, open }) => (
        <button
          onClick={toggle}
          aria-expanded={open}
          aria-haspopup="menu"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-sm font-semibold text-snow shadow-sm shadow-brand-600/20 hover:bg-brand-700 sm:px-4"
        >
          <Plus className="size-4" />
          <span className="hidden min-[420px]:inline">New</span>
        </button>
      )}
    >
      {(close) => (
        <div className="p-1.5" role="menu">
          <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">What happened?</p>
          {actions.map((a) => (
            <QuickActionItem key={a.id} action={a} onDone={close} />
          ))}
          <button
            onClick={() => {
              close();
              navigate("/guide");
            }}
            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border-t border-line px-3 pt-2.5 pb-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            <BookOpen className="size-3.5" /> Not sure? Open the guide
          </button>
        </div>
      )}
    </Popover>
  );
}
