import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Cloud, Database, Download, RotateCcw, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { AppearanceCard, LoginSettingsCard } from "@/components/AccountSettings";
import { downloadFile } from "@/lib/export";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";

export default function Settings() {
  const { settings, updateSettings, transactions, resetData, mode } = useFinance();
  const online = mode === "supabase";
  const { toast } = useUI();
  const [budget, setBudget] = useState(String(settings.monthlyBudget));
  const [opening, setOpening] = useState(String(settings.openingBalance));
  const [overdue, setOverdue] = useState(String(settings.overdueAfterDays));
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setBudget(String(settings.monthlyBudget));
    setOpening(String(settings.openingBalance));
    setOverdue(String(settings.overdueAfterDays));
  }, [settings]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const b = Number(budget);
    const o = Number(opening);
    const d = Math.round(Number(overdue));
    if (!Number.isFinite(b) || b < 0 || !Number.isFinite(o) || !Number.isFinite(d) || d < 1) {
      toast("Please enter valid numbers", "error");
      return;
    }
    try {
      await updateSettings({ monthlyBudget: b, openingBalance: o, overdueAfterDays: d });
      toast("Settings saved");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Settings" subtitle="Login, appearance, budget and data." />

      <LoginSettingsCard />
      <AppearanceCard />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Budget & Balances</CardTitle>
            <CardDescription>Used to calculate the dashboard summary cards.</CardDescription>
          </div>
        </CardHeader>
        <form onSubmit={save} className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="s-budget">Monthly budget (LKR)</Label>
            <Input id="s-budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.]/g, ""))} />
          </div>
          <div>
            <Label htmlFor="s-opening">Opening balance (LKR)</Label>
            <Input id="s-opening" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.-]/g, ""))} />
          </div>
          <div>
            <Label htmlFor="s-overdue">Mark unpaid items overdue after (days)</Label>
            <Input id="s-overdue" inputMode="numeric" value={overdue} onChange={(e) => setOverdue(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="flex items-end sm:justify-end">
            <Button type="submit" className="w-full sm:w-auto">
              Save Changes
            </Button>
          </div>
        </form>
      </Card>

      <Link to="/cost-comparison" className="block">
        <Card className="flex items-center gap-4 p-5 transition-shadow hover:shadow-pop">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <Scale className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-semibold text-ink">Cost & Stability Comparison</p>
            <p className="text-xs text-muted">
              Custom lightweight build vs. low-cost SaaS
              {settings.selectedPlan && (
                <span className="font-semibold text-brand-600"> · Selected: {settings.selectedPlan === "custom" ? "Custom build" : "SaaS"}</span>
              )}
            </p>
          </div>
          <ChevronRight className="size-5 text-muted" />
        </Card>
      </Link>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Data</CardTitle>
            <CardDescription>
              {online ? (
                <>
                  {transactions.length} transactions in the shared Supabase database. Changes sync live across your devices.
                </>
              ) : (
                <>
                  Offline demo mode — {transactions.length} transactions stored in this browser only. Add Supabase keys to
                  <code className="mx-1 rounded bg-slate-100 px-1 py-0.5 text-[11px]">.env.local</code> to use the same data on any device.
                </>
              )}
            </CardDescription>
          </div>
          {online ? <Cloud className="hidden size-5 text-emerald-600 sm:block" /> : <Database className="hidden size-5 text-muted sm:block" />}
        </CardHeader>
        <div className="flex flex-col gap-2 px-5 pb-5 sm:flex-row">
          <Button
            variant="outline"
            onClick={() =>
              downloadFile(
                `twky-finance-backup-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(
                  {
                    settings,
                    // Signed URLs expire; keep only the storage path for online receipts.
                    transactions: online
                      ? transactions.map((t) => (t.receipt ? { ...t, receipt: { ...t.receipt, url: undefined } } : t))
                      : transactions,
                  },
                  null,
                  2,
                ),
                "application/json",
              )
            }
          >
            <Download /> Export backup (JSON)
          </Button>
          {online ? (
            transactions.length === 0 && (
              <Button variant="outline" onClick={() => setConfirmReset(true)}>
                <RotateCcw /> Import 2026 income records
              </Button>
            )
          ) : (
            <Button variant="outline" className="text-red-600 hover:border-red-200 hover:bg-red-50" onClick={() => setConfirmReset(true)}>
              <RotateCcw /> Reset to 2026 income records
            </Button>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        title={online ? "Import 2026 income records?" : "Reset all data?"}
        confirmLabel={online ? "Import records" : "Reset data"}
        message={
          online
            ? "The 26 income records from the 2026 Google Sheet will be added to the shared database."
            : "All transactions, receipts and settings in this browser will be replaced with the 26 income records from the 2026 Google Sheet. Export a backup first if you need it."
        }
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => {
          try {
            await resetData();
            toast(online ? "2026 income records imported" : "2026 income records restored");
          } catch (err) {
            toast((err as Error).message, "error");
          } finally {
            setConfirmReset(false);
          }
        }}
      />
    </div>
  );
}
