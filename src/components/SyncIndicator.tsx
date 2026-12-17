import { cn } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";

const META = {
  live: { label: "Live", dot: "bg-emerald-500", text: "text-emerald-700", title: "Connected — changes by anyone appear here automatically." },
  connecting: { label: "Reconnecting…", dot: "bg-orange-500 animate-pulse", text: "text-orange-700", title: "Reconnecting to the shared database. Data will refresh when it is back." },
  offline: { label: "This browser only", dot: "bg-slate-400", text: "text-slate-600", title: "Offline mode: data is saved in this browser only and is not shared. Connect Supabase to share it." },
} as const;

/** Shows whether changes made by other users arrive live. */
export function SyncIndicator() {
  const { syncStatus } = useFinance();
  const m = META[syncStatus];
  return (
    <span
      role="status"
      title={m.title}
      className={cn("inline-flex h-8 items-center gap-2 rounded-full border border-line bg-white px-3 text-xs font-semibold", m.text)}
    >
      <span className={cn("size-2 rounded-full", m.dot)} />
      <span className="hidden sm:inline">{m.label}</span>
      <span className="sr-only sm:hidden">{m.label}</span>
    </span>
  );
}
