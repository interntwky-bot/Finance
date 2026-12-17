import { Select } from "@/components/ui/input";
import { useFinance } from "@/store/FinanceContext";

/** Client dropdown. Archived clients are hidden unless currently selected. */
export function ClientSelect({
  id,
  value,
  onChange,
  allowNone,
  noneLabel = "No client",
  invalid,
}: {
  id?: string;
  value: string;
  onChange: (id: string) => void;
  allowNone?: boolean;
  noneLabel?: string;
  invalid?: boolean;
}) {
  const { clients } = useFinance();
  const visible = clients.filter((c) => c.active || c.id === value);
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid}>
      {allowNone ? <option value="">{noneLabel}</option> : <option value="" disabled>Select a client…</option>}
      {visible.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
          {!c.active ? " (archived)" : ""}
        </option>
      ))}
    </Select>
  );
}
