import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SummaryTone = "green" | "pink" | "orange" | "blue";

const tones: Record<SummaryTone, { bg: string; icon: string }> = {
  green: { bg: "bg-tile-green", icon: "bg-white text-emerald-600" },
  pink: { bg: "bg-tile-pink", icon: "bg-white text-pink-600" },
  orange: { bg: "bg-tile-orange", icon: "bg-white text-orange-600" },
  blue: { bg: "bg-tile-blue", icon: "bg-white text-blue-600" },
};

export function SummaryCard({
  title,
  value,
  icon: Icon,
  tone,
  footer,
  onClick,
}: {
  title: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: SummaryTone;
  footer?: ReactNode;
  onClick?: () => void;
}) {
  const t = tones[tone];
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col rounded-2xl p-4 text-left sm:p-5",
        t.bg,
        onClick && "transition-shadow hover:shadow-pop",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold text-slate-600 sm:text-[13px]">{title}</p>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl shadow-sm", t.icon)}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <div className="tabular mt-2 truncate text-lg font-bold tracking-tight text-ink sm:text-[22px]">{value}</div>
      {footer && <div className="mt-2 text-xs text-slate-600">{footer}</div>}
    </Comp>
  );
}
