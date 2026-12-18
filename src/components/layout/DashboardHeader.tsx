import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Bell, ChevronDown, CircleHelp, LogOut, Menu, Search, AlertTriangle, Clock, Settings } from "lucide-react";
import { NewMenu } from "@/components/QuickActions";
import { Popover } from "@/components/ui/popover";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SyncIndicator } from "@/components/SyncIndicator";
import { useAuth } from "@/store/AuthContext";
import { formatShortDate } from "@/lib/dates";
import { getDisplayStatus } from "@/lib/finance";
import { cn, formatLKR, initials } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";

export function DashboardHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { transactions, settings, stats } = useFinance();
  const { openTransactionModal, toast } = useUI();
  const { user, signOut } = useAuth();
  const [q, setQ] = useState("");

  // Keep header search in sync with the Transactions page query string.
  useEffect(() => {
    setQ(location.pathname === "/transactions" ? (params.get("q") ?? "") : "");
  }, [location.pathname, params]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/transactions?q=${encodeURIComponent(q.trim())}` : "/transactions");
  };

  const unpaid = transactions.filter((t) => t.status !== "paid").slice(0, 6);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <button
          onClick={onOpenMenu}
          className="-ml-1 rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>

        <form onSubmit={submit} className="relative max-w-md flex-1" role="search">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search transactions…"
            aria-label="Search transactions"
            className="h-10 w-full rounded-xl border border-transparent bg-slate-100/80 pr-3 pl-10 text-sm placeholder:text-slate-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none"
          />
        </form>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
          <NewMenu />
          <SyncIndicator />
          <button
            onClick={() => navigate("/guide")}
            className={cn(
              "hidden size-10 sm:grid place-items-center rounded-xl border border-line bg-white text-slate-600 hover:bg-slate-50",
              location.pathname === "/guide" && "border-brand-200 bg-brand-50 text-brand-700",
            )}
            aria-label="Guide — where to do what"
            title="Guide — where to do what"
          >
            <CircleHelp className="size-[18px]" />
          </button>
          <ThemeToggle />
          <Popover
            className="w-[min(92vw,340px)]"
            trigger={({ toggle, open }) => (
              <button
                onClick={toggle}
                className={cn(
                  "relative grid size-10 place-items-center rounded-xl border border-line bg-white text-slate-600 hover:bg-slate-50",
                  open && "border-brand-200 bg-brand-50 text-brand-700",
                )}
                aria-label={`Notifications (${stats.pendingCount} unpaid)`}
              >
                <Bell className="size-[18px]" />
                {stats.pendingCount > 0 && (
                  <span className="tabular absolute -top-1 -right-1 grid min-w-[18px] place-items-center rounded-full bg-orange-500 px-1 text-[10px] leading-[18px] font-bold text-snow ring-2 ring-white">
                    {stats.pendingCount}
                  </span>
                )}
              </button>
            )}
          >
            {(close) => (
              <div>
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <p className="text-sm font-semibold">Notifications</p>
                  <span className="text-xs text-muted">{stats.pendingCount} unpaid</span>
                </div>
                {unpaid.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted">You’re all caught up 🎉</p>
                ) : (
                  <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                    {unpaid.map((t) => {
                      const overdue = getDisplayStatus(t, settings.overdueAfterDays) === "overdue";
                      return (
                        <li key={t.id}>
                          <button
                            onClick={() => {
                              close();
                              openTransactionModal(t);
                            }}
                            className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50"
                          >
                            <span
                              className={cn(
                                "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                                overdue ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600",
                              )}
                            >
                              {overdue ? <AlertTriangle className="size-4" /> : <Clock className="size-4" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-semibold text-ink">{t.description}</span>
                              <span className="block text-xs text-muted">
                                {overdue ? "Overdue" : "Pending"} · {formatShortDate(t.date)} · {formatLKR(t.amount)}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <button
                  onClick={() => {
                    close();
                    navigate("/payments");
                  }}
                  className="w-full border-t border-line px-4 py-2.5 text-center text-xs font-semibold text-brand-600 hover:bg-brand-50 sm:rounded-b-2xl"
                >
                  View all pending items
                </button>
              </div>
            )}
          </Popover>

          <Popover
            className="w-56"
            trigger={({ toggle, open }) => (
              <button
                onClick={toggle}
                aria-label="Account menu"
                aria-expanded={open}
                className="flex items-center gap-2.5 rounded-xl py-1 pr-1 pl-1 hover:bg-slate-50 sm:border-l sm:border-line sm:pl-3"
              >
                <span className="grid size-10 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-700 ring-2 ring-white">
                  {initials(user.name)}
                </span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block text-[13px] font-semibold text-ink">{user.name}</span>
                  <span className="block text-[11px] text-muted">{user.role}</span>
                </span>
                <ChevronDown className={cn("hidden size-4 text-muted transition-transform md:block", open && "rotate-180")} />
              </button>
            )}
          >
            {(close) => (
              <div className="p-1.5">
                <p className="truncate px-3 pt-1.5 pb-2 text-xs text-muted">
                  Signed in as <span className="font-semibold text-ink">{user.name}</span>
                </p>
                <button
                  onClick={() => {
                    close();
                    navigate("/settings");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="size-4" /> Change password
                </button>
                <button
                  onClick={() => {
                    close();
                    signOut().catch((e: Error) => toast(e.message, "error"));
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-red-600 hover:bg-red-50"
                >
                  <LogOut className="size-4" /> Log out
                </button>
              </div>
            )}
          </Popover>
        </div>
      </div>
    </header>
  );
}
