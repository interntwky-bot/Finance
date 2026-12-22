import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, HandCoins, Receipt, Wallet } from "lucide-react";
import { SummaryCard } from "@/components/SummaryCard";
import { PaymentStatusTable } from "@/components/PaymentStatusTable";
import { greeting } from "@/lib/dates";
import { computePeriodStats } from "@/lib/finance";
import { cn, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { usePeriod } from "@/store/PeriodContext";

/** Summary: four numbers for the chosen period, then who has paid. */
export default function Dashboard() {
  const { transactions, settings } = useFinance();
  const period = usePeriod();
  const navigate = useNavigate();

  const stats = useMemo(
    () => computePeriodStats(transactions, settings, period.range, period.monthCount),
    [transactions, settings, period.range, period.monthCount],
  );
  const overBudget = stats.budget > 0 && stats.budgetRemaining < 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{greeting()}!</h1>

      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4" aria-label="Summary">
        <SummaryCard
          title="Received"
          value={formatLKR(stats.received)}
          icon={HandCoins}
          tone="green"
          footer={<>Money in during {period.label}</>}
        />
        <SummaryCard
          title="Still to receive"
          value={formatLKR(stats.receivableAmount)}
          icon={Clock}
          tone="orange"
          onClick={() => navigate("/payments")}
          footer={
            <>
              {stats.receivableCount} unpaid
              {stats.overdueCount > 0 && <span className="font-semibold text-red-600"> · {stats.overdueCount} overdue</span>}
            </>
          }
        />
        <SummaryCard
          title="Expenses"
          value={formatLKR(stats.expenses)}
          icon={Receipt}
          tone="pink"
          onClick={() => navigate("/transactions?type=expense")}
          footer={
            stats.budget > 0 ? (
              <span className={cn(overBudget && "font-semibold text-red-600")}>
                {overBudget
                  ? `${formatLKR(-stats.budgetRemaining, { compact: true })} over the ${formatLKR(stats.budget, { compact: true })} budget`
                  : `${formatLKR(stats.budgetRemaining, { compact: true })} left of ${formatLKR(stats.budget, { compact: true })} budget`}
              </span>
            ) : undefined
          }
        />
        <SummaryCard
          title="Balance"
          value={formatLKR(stats.balance)}
          icon={Wallet}
          tone="blue"
          footer={<>{period.range ? `At the end of ${period.label}` : "All money in minus all money out"}</>}
        />
      </section>

      <PaymentStatusTable />
    </div>
  );
}
