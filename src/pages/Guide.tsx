import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  LayoutDashboard,
  PieChart,
  ReceiptText,
  Scale,
  Search,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useQuickActions, type QuickActionId } from "@/components/QuickActions";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Task {
  q: string;
  steps: ReactNode[];
  /** Either run a quick action, or go to a page. */
  action?: QuickActionId;
  to?: string;
  toLabel?: string;
  keywords?: string;
}

const GROUPS: { title: string; tasks: Task[] }[] = [
  {
    title: "Choosing a month or year",
    tasks: [
      {
        q: "See a different month or year",
        keywords: "year month period 2026 2027 january filter date range previous next whole year all years",
        steps: [
          <>Use <b>Showing</b> at the top of the Dashboard, Transactions, Payments, Clients and Reports.</>,
          <>Pick a <b>month</b> and <b>year</b>, or <b>Whole year</b> for all 12 months. Use the arrows to step back or forward, and <b>Today</b> to return to this month.</>,
          <>Choose <b>All years</b> to see everything. Every page follows the same choice.</>,
        ],
      },
      {
        q: "Add records for a new year (e.g. January 2027)",
        keywords: "new year 2027 january add record start",
        steps: [
          <>Set <b>Showing</b> to that month, e.g. <b>January 2027</b>.</>,
          <>Use <b>+ New</b> — the date starts in the month you’re viewing, so it lands in the right place.</>,
          <>For retainers, open the client: the <b>Retainer Tracker</b> shows the year you picked.</>,
        ],
      },
    ],
  },
  {
    title: "Money coming in",
    tasks: [
      {
        q: "A client paid us",
        action: "receive",
        keywords: "received payment retainer income bank cheque cash settle",
        steps: [
          <>Click <b>+ New → Payment received</b> (top bar).</>,
          "Choose the client. Anything they still owe is listed — pick it, or choose “A new payment”.",
          "Enter the amount, date and method, then Save. Paid less than the full amount? The rest stays as “still to receive”.",
        ],
      },
      {
        q: "Record this month’s retainer",
        to: "/clients",
        toLabel: "Open Clients",
        keywords: "monthly retainer tracker month",
        steps: [
          <>Click <b>+ New → Payment received</b> and pick the client — the retainer amount is filled in.</>,
          <>To see all months at once, open the client in <b>Clients</b> and use the <b>Retainer Tracker</b>.</>,
        ],
      },
      {
        q: "A client owes us (send an invoice)",
        action: "invoice",
        keywords: "invoice pending owe due bill client",
        steps: [
          <>Click <b>+ New → Money to receive</b>.</>,
          "Pick the client, amount and due date. It is saved as Pending.",
          <>When they pay, use <b>Payment received</b> and pick it from the list.</>,
        ],
      },
      {
        q: "See who hasn’t paid yet",
        to: "/",
        toLabel: "Open Dashboard",
        keywords: "outstanding overdue chase pending unpaid",
        steps: [
          <>Open the <b>Dashboard</b>. The <b>Who has paid</b> table shows every client by month: <b>green</b> paid, <b>amber</b> part paid, <b>orange</b> not paid yet, <b>red</b> overdue. Click a cell to record the payment.</>,
          <><b>Payments → To Receive</b> lists each unpaid item.</>,
          <>The number next to <b>Payments</b> in the menu is how many items are unpaid.</>,
        ],
      },
    ],
  },
  {
    title: "Money going out",
    tasks: [
      {
        q: "We paid for something",
        action: "expense",
        keywords: "expense spend bought paid cost receipt",
        steps: [
          <>Click <b>+ New → Expense paid</b>.</>,
          <>Choose <b>Internal</b> (running TWKY) or <b>External</b> (spent on a client’s work — pick the client).</>,
          "Add the amount, category and a receipt photo or PDF if you have one.",
        ],
      },
      {
        q: "A bill we’ll pay later",
        action: "bill",
        keywords: "bill payable owe later pending supplier",
        steps: [
          <>Click <b>+ New → Bill to pay later</b>. It is saved as Pending.</>,
          <>When you pay it, open <b>Payments → To Pay</b> and click <b>Mark as Paid</b>.</>,
        ],
      },
      {
        q: "Attach or view a receipt",
        to: "/transactions",
        toLabel: "Open Transactions",
        keywords: "receipt photo pdf upload attachment",
        steps: [
          <>Open <b>Transactions</b> and find the item (use search or filters).</>,
          "Click the receipt icon on its row to view or upload it.",
        ],
      },
    ],
  },
  {
    title: "Clients",
    tasks: [
      {
        q: "Add a new client",
        action: "client",
        keywords: "new client customer add",
        steps: [
          <>Click <b>+ New → New client</b>.</>,
          "Choose Retainer (enter the monthly amount), Project or Consultation, then Save.",
        ],
      },
      {
        q: "See everything about one client",
        to: "/clients",
        toLabel: "Open Clients",
        keywords: "client detail history balance",
        steps: [
          <>Open <b>Clients</b> and click a name: received, outstanding, costs, retainer months and every transaction.</>,
          <>A client has finished? Use <b>Archive</b> on their page — their history is kept.</>,
        ],
      },
    ],
  },
  {
    title: "Reports",
    tasks: [
      {
        q: "Statement for a client",
        to: "/reports/clients",
        toLabel: "Open Client Reports",
        keywords: "statement client report pdf print csv share",
        steps: [
          <>Open <b>Reports → Client Reports</b> (or the <b>Report</b> button on a client’s page).</>,
          "Choose the client and period, then Print / PDF or download CSV.",
        ],
      },
      {
        q: "Income vs. expenses, and where money goes",
        to: "/reports",
        toLabel: "Open Reports",
        keywords: "profit cash flow category monthly chart",
        steps: [<>Open <b>Reports</b> and choose the period. Use <b>Export</b> for a CSV.</>],
      },
    ],
  },
  {
    title: "Fixing mistakes",
    tasks: [
      {
        q: "Edit or delete an entry",
        to: "/transactions",
        toLabel: "Open Transactions",
        keywords: "edit change wrong delete remove mistake undo",
        steps: [
          <>Open <b>Transactions</b>, search for it, and click the row to edit.</>,
          "Use the bin icon to delete it. Deleting can’t be undone, and everyone will see the change.",
        ],
      },
    ],
  },
  {
    title: "Login & settings",
    tasks: [
      {
        q: "Change the username or password",
        to: "/settings",
        toLabel: "Open Settings",
        keywords: "password username login security",
        steps: [<>Open <b>Settings → Login</b>, enter the new details and the current password, then Save. Tell the team the new password.</>],
      },
      {
        q: "Change the monthly budget or overdue days",
        to: "/settings",
        toLabel: "Open Settings",
        keywords: "budget balance overdue days settings",
        steps: [<>Open <b>Settings → Budget & Balances</b>.</>],
      },
      {
        q: "Dark mode",
        keywords: "dark light theme",
        steps: [<>Click the <b>moon / sun</b> button in the top bar, or choose in <b>Settings → Appearance</b>.</>],
      },
    ],
  },
];

const PAGES: { to: string; label: string; icon: LucideIcon; text: string }[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, text: "Summary for the chosen month or year: received, still to receive, expenses, balance — and the colour table of who has paid." },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight, text: "Every expense and payment. Search, filter, edit, delete and attach receipts." },
  { to: "/payments", label: "Payments", icon: Wallet, text: "To Receive (clients owe), To Pay (TWKY owes) and the full Payment History." },
  { to: "/clients", label: "Clients", icon: Building2, text: "All clients with received / outstanding. Click one for its retainer months and history." },
  { to: "/reports", label: "Reports", icon: PieChart, text: "Income vs. expenses, categories, internal vs. client costs, client profitability." },
  { to: "/reports/clients", label: "Client Reports", icon: ReceiptText, text: "Printable statements per client or for all clients, for any period." },
  { to: "/settings", label: "Settings", icon: Settings, text: "Login, appearance, budget, overdue days, and data backup." },
  { to: "/cost-comparison", label: "Cost Comparison", icon: Scale, text: "Planning page comparing long-term options for running the finance tracker." },
];

export default function Guide() {
  const actions = useQuickActions();
  const byId = useMemo(() => new Map(actions.map((a) => [a.id, a])), [actions]);
  const [q, setQ] = useState("");

  const needle = q.trim().toLowerCase();
  const groups = useMemo(
    () =>
      GROUPS.map((g) => ({
        ...g,
        tasks: needle
          ? g.tasks.filter((t) => `${g.title} ${t.q} ${t.keywords ?? ""}`.toLowerCase().includes(needle))
          : g.tasks,
      })).filter((g) => g.tasks.length),
    [needle],
  );

  return (
    <div>
      <PageHeader title="Guide" subtitle="Everything new starts from the blue + New button. Here’s where everything else is." />

      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="How do I… (e.g. retainer, receipt, invoice)"
          aria-label="Search the guide"
          className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-10 text-sm placeholder:text-slate-400 focus:border-brand-300 focus:ring-4 focus:ring-brand-100 focus:outline-none"
        />
      </div>

      {groups.length === 0 && (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
          Nothing matches “{q}”. Try another word, or browse the pages below.
        </p>
      )}

      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2.5 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">{g.title}</h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {g.tasks.map((t) => {
                const action = t.action ? byId.get(t.action) : undefined;
                return (
                  <Card key={t.q} className="flex flex-col p-4">
                    <h3 className="text-[15px] font-semibold text-ink">{t.q}</h3>
                    <ol className="mt-2 flex-1 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-slate-600 marker:font-semibold marker:text-brand-600">
                      {t.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    {(action || t.to) && (
                      <div className="mt-3">
                        {action ? (
                          <Button size="sm" onClick={action.run}>
                            <action.icon /> {action.label}
                          </Button>
                        ) : (
                          <Link
                            to={t.to!}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                          >
                            {t.toLabel} <ArrowRight className="size-3.5" />
                          </Link>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="mb-2.5 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">What’s on each page</h2>
        <Card className="divide-y divide-line">
          {PAGES.map((p) => (
            <Link key={p.to} to={p.to} className="group flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <p.icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-ink">{p.label}</span>
                <span className="block text-xs text-muted">{p.text}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-slate-300 group-hover:text-brand-600" />
            </Link>
          ))}
        </Card>
      </section>

      <section className="mt-8 mb-2">
        <h2 className="mb-2.5 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">What the labels mean</h2>
        <Card className="grid grid-cols-1 gap-3 p-4 text-[13px] text-slate-600 sm:grid-cols-2">
          <Legend badge={<StatusBadge status="paid" />}>Money has been received or paid.</Legend>
          <Legend badge={<StatusBadge status="pending" />}>Still to be received or paid.</Legend>
          <Legend badge={<StatusBadge status="overdue" />}>Pending for longer than the overdue days set in Settings.</Legend>
          <Legend
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-emerald-700">
                <span className="size-2 rounded-full bg-emerald-500" /> Live
              </span>
            }
          >
            Connected — everyone sees changes within seconds.
          </Legend>
          <Legend badge={<Tag>Internal</Tag>}>Cost of running TWKY itself.</Legend>
          <Legend badge={<Tag>External</Tag>}>Spent on a client’s work — counted against that client.</Legend>
        </Card>
      </section>
    </div>
  );
}

function Legend({ badge, children }: { badge: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0">{badge}</span>
      <span>{children}</span>
    </div>
  );
}
function Tag({ children }: { children: ReactNode }) {
  return <span className={cn("inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600")}>{children}</span>;
}
