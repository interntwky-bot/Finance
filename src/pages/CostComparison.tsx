import { Code2, Cloud, Info } from "lucide-react";
import { ComparisonCard, type ComparisonOption } from "@/components/ComparisonCard";
import { PageHeader } from "@/components/PageHeader";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";

const OPTIONS: ComparisonOption[] = [
  {
    id: "custom",
    title: "Custom Lightweight Build",
    description: "This app, hosted on low-cost infrastructure and shaped around how TWKY actually works.",
    icon: Code2,
    highlights: ["Low maintenance", "Stable", "Customizable"],
    monthlyCost: "LKR 1,000–2,000",
    setupCost: "LKR 10,000–15,000",
    stability: 4,
    stabilityLabel: "High",
    maintenance: "Low",
    recommended: true,
  },
  {
    id: "saas",
    title: "Low-Cost Existing SaaS",
    description: "An off-the-shelf expense tool with a per-seat subscription and fixed workflows.",
    icon: Cloud,
    highlights: ["Ready-made tool", "Minimal setup"],
    monthlyCost: "LKR 3,000–6,000",
    setupCost: "Minimal",
    stability: 4,
    stabilityLabel: "High",
    maintenance: "Very low",
  },
];

export default function CostComparison() {
  const { settings, updateSettings } = useFinance();
  const { toast } = useUI();

  return (
    <div>
      <PageHeader title="Cost & Stability Comparison" subtitle="Two ways TWKY can run its finance tracking long-term." />

      <div className="grid grid-cols-1 gap-6 pt-3 md:grid-cols-2 xl:max-w-5xl">
        {OPTIONS.map((o) => (
          <ComparisonCard
            key={o.id}
            option={o}
            selected={settings.selectedPlan === o.id}
            onChoose={async () => {
              try {
                await updateSettings({ selectedPlan: o.id });
                toast(`“${o.title}” saved as the preferred option`);
              } catch (err) {
                toast((err as Error).message, "error");
              }
            }}
          />
        ))}
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 text-xs leading-relaxed text-muted xl:max-w-5xl">
        <Info className="mt-0.5 size-4 shrink-0 text-brand-500" />
        <p>
          These are illustrative estimates, not verified vendor prices. Actual costs depend on hosting provider, number of
          users, exchange rates and any extra features you add.
        </p>
      </div>
    </div>
  );
}
