import { clientTypeMeta } from "@/data/clientTypes";
import { cn } from "@/lib/utils";
import type { ClientType } from "@/types";

export function ClientTypeBadge({ type, className }: { type: ClientType; className?: string }) {
  const m = clientTypeMeta(type);
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", m.badge, className)}>
      {m.label}
    </span>
  );
}
