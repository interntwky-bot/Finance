import { getCategory } from "@/data/categories";
import { cn } from "@/lib/utils";

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const c = getCategory(category);
  const Icon = c.icon;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", c.chip, className)}>
      <Icon className="size-4" />
    </span>
  );
}

export function CategoryTag({ category }: { category: string }) {
  const c = getCategory(category);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-xs font-medium whitespace-nowrap text-slate-600 ring-1 ring-line ring-inset">
      <span className="size-1.5 rounded-full" style={{ background: c.color }} />
      {c.name}
    </span>
  );
}
