import { cn } from "@/lib/utils";

interface Option<T extends string> {
  value: T;
  label: string;
  activeClass?: string;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  name,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Option<T>[];
  className?: string;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label={name} className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-slate-100 p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-8 rounded-lg text-sm font-semibold transition-colors",
              active ? (o.activeClass ?? "bg-white text-ink shadow-sm") : "text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
