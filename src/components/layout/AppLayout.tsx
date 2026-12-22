import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { DashboardHeader } from "./DashboardHeader";
import { TransactionModal } from "@/components/TransactionModal";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { ReceivePaymentDialog } from "@/components/ReceivePaymentDialog";
import { ClientModal } from "@/components/ClientModal";
import { useUI } from "@/store/UIContext";
import { PeriodPicker } from "@/components/PeriodPicker";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";

const COLLAPSE_KEY = "twky.ui.sidebarCollapsed";
/** Pages whose figures follow the shared Year / Month picker. */
const PERIOD_PAGES = [/^\/$/, /^\/transactions$/, /^\/payments$/, /^\/clients(\/[^/]+)?$/, /^\/reports$/];

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { loading, error, refresh, transactions } = useFinance();
  const [retrying, setRetrying] = useState(false);
  const { newClientOpen, closeNewClient } = useUI();
  const navigate = useNavigate();

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-dvh">
      <div className="print:hidden">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
      </div>
      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[76px]" : "lg:pl-[248px]", "print:pl-0")}>
        <div className="print:hidden">
          <DashboardHeader onOpenMenu={() => setMobileOpen(true)} />
        </div>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-8 print:max-w-none print:p-0">
          {error && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center">
              <AlertTriangle className="size-4 shrink-0 text-red-600" />
              <div className="flex-1 text-sm">
                <p className="font-semibold text-red-800">
                  {transactions.length ? "Couldn’t refresh data — showing the last loaded version." : "Couldn’t load your data."}
                </p>
                <p className="text-xs text-red-700">{error}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={retrying}
                onClick={async () => {
                  setRetrying(true);
                  await refresh();
                  setRetrying(false);
                }}
              >
                <RotateCw className={cn(retrying && "animate-spin")} /> Retry
              </Button>
            </div>
          )}
          {!loading && PERIOD_PAGES.some((r) => r.test(location.pathname)) && (
            <div className="mb-4 flex flex-wrap items-center justify-end gap-2 sm:mb-5 print:hidden">
              <span className="text-xs font-semibold text-muted">Showing</span>
              <PeriodPicker />
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-32 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" /> Loading finance data…
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
      <TransactionModal />
      <ReceiptDialog />
      <ReceivePaymentDialog />
      <ClientModal open={newClientOpen} onClose={closeNewClient} onSaved={(c) => navigate(`/clients/${c.id}`)} />
    </div>
  );
}
