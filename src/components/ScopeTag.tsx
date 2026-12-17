import { Building2, Briefcase } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExpenseScope } from "@/types";

export function ScopeTag({ scope, className }: { scope: ExpenseScope; className?: string }) {
  const external = scope === "external";
  const Icon = external ? Briefcase : Building2;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide whitespace-nowrap uppercase",
        external ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-600",
        className,
      )}
      title={external ? "External — spent for a client" : "Internal — running TWKY"}
    >
      <Icon className="size-3" />
      {external ? "External" : "Internal"}
    </span>
  );
}
