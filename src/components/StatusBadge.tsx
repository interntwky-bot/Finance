import { cn } from "@/lib/utils";
import type { DisplayStatus } from "@/types";

const styles: Record<DisplayStatus, { label: string; cls: string; dot: string }> = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", dot: "bg-emerald-500" },
  pending: { label: "Pending", cls: "bg-orange-50 text-orange-700 ring-orange-600/15", dot: "bg-orange-500" },
  overdue: { label: "Overdue", cls: "bg-red-50 text-red-700 ring-red-600/15", dot: "bg-red-500" },
};

export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const s = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.cls,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}
