import type { LucideIcon } from "lucide-react";
import { Check, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ComparisonOption {
  id: "custom" | "saas";
  title: string;
  description: string;
  icon: LucideIcon;
  highlights: string[];
  monthlyCost: string;
  setupCost: string;
  stability: number; // 1..5
  stabilityLabel: string;
  maintenance: string;
  recommended?: boolean;
}

export function ComparisonCard({
  option,
  selected,
  onChoose,
}: {
  option: ComparisonOption;
  selected: boolean;
  onChoose: () => void;
}) {
  const Icon = option.icon;
  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border bg-white p-5 shadow-card sm:p-6",
        option.recommended ? "border-brand-300 ring-4 ring-brand-50" : "border-line",
        selected && "border-brand-500 ring-brand-100",
      )}
    >
      {option.recommended && (
        <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-snow shadow-sm">
          <Star className="size-3 fill-current" /> Recommended
        </span>
      )}

      <div className="flex items-start gap-3.5">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", option.recommended ? "bg-brand-50 text-brand-600" : "bg-sky-50 text-sky-600")}>
          <Icon className="size-5" />
        </span>
        <div>
          <h3 className="text-base font-semibold text-ink">{option.title}</h3>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{option.description}</p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap gap-1.5">
        {option.highlights.map((h) => (
          <li key={h} className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-line ring-inset">
            <Check className="size-3 text-emerald-600" /> {h}
          </li>
        ))}
      </ul>

      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-tile-blue/60 p-3">
          <dt className="text-[11px] font-semibold text-slate-500 uppercase">Monthly cost</dt>
          <dd className="tabular mt-1 text-[15px] font-bold text-ink">{option.monthlyCost}</dd>
        </div>
        <div className="rounded-xl bg-tile-orange/60 p-3">
          <dt className="text-[11px] font-semibold text-slate-500 uppercase">Setup cost</dt>
          <dd className="tabular mt-1 text-[15px] font-bold text-ink">{option.setupCost}</dd>
        </div>
      </dl>

      <dl className="mt-4 divide-y divide-line text-[13px]">
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-muted">Stability</dt>
          <dd className="flex items-center gap-2">
            <span className="flex gap-0.5" aria-label={`${option.stability} out of 5`}>
              {Array.from({ length: 5 }, (_, i) => (
                <span key={i} className={cn("h-1.5 w-4 rounded-full", i < option.stability ? "bg-emerald-500" : "bg-slate-200")} />
              ))}
            </span>
            <span className="font-semibold text-ink">{option.stabilityLabel}</span>
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-muted">Maintenance effort</dt>
          <dd className="font-semibold text-ink">{option.maintenance}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-5">
        <Button
          onClick={onChoose}
          variant={selected ? "secondary" : option.recommended ? "primary" : "outline"}
          size="lg"
          className="w-full"
          aria-pressed={selected}
        >
          {selected ? (
            <>
              <Check /> Selected
            </>
          ) : (
            "Choose This Option"
          )}
        </Button>
      </div>
    </div>
  );
}
