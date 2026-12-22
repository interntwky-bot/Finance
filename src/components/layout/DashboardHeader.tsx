import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, LogOut, Menu, Search, Settings } from "lucide-react";
import { NewMenu } from "@/components/QuickActions";
import { Popover } from "@/components/ui/popover";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SyncIndicator } from "@/components/SyncIndicator";
import { useAuth } from "@/store/AuthContext";


import { cn, initials } from "@/lib/utils";
import { useUI } from "@/store/UIContext";

export function DashboardHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { toast } = useUI();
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
          <ThemeToggle />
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
