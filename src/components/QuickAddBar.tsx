import { useState, type FormEvent } from "react";
import { Plus, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { categoriesFor } from "@/data/categories";
import { useAuth } from "@/store/AuthContext";
import { today } from "@/lib/dates";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";

/**
 * Fill description + amount and press the button (or Enter) to log a paid
 * expense dated today. Leave a field empty and the full form opens instead.
 */
export function QuickAddBar() {
  const { addTransaction } = useFinance();
  const { openTransactionModal, toast } = useUI();
  const { user } = useAuth();
  const expenseCats = categoriesFor("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(expenseCats[0]!.name);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount.replace(/,/g, ""));
    const valid = description.trim() && Number.isFinite(value) && value > 0;
    if (!valid) {
      openTransactionModal(undefined, {
        type: "expense",
        description: description.trim() || undefined,
        amount: value > 0 ? value : undefined,
        category,
      });
      return;
    }
    try {
      await addTransaction({
        type: "expense",
        description: description.trim(),
        amount: Math.round(value * 100) / 100,
        category,
        date: today(),
        status: "paid",
        expenseScope: "internal",
        paidDate: today(),
        recordedBy: user.name,
      });
      toast("Expense logged");
      setDescription("");
      setAmount("");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-3 shadow-card xl:flex-row xl:items-center xl:gap-2.5 xl:p-2.5 xl:pl-4"
    >
      <div className="flex items-center gap-2.5 xl:w-44 xl:shrink-0">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Zap className="size-4" />
        </span>
        <div className="leading-tight">
          <p className="text-[13px] font-semibold text-ink">Quick add</p>
          <p className="text-[11px] text-muted">Internal · paid today</p>
        </div>
      </div>
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_150px_200px]">
        <Input
          placeholder="What was it for?"
          aria-label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="col-span-2 sm:col-span-1"
          maxLength={120}
        />
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-muted">LKR</span>
          <Input
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Amount in LKR"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))}
            className="tabular pl-11"
          />
        </div>
        <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {expenseCats.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" size="lg" className="w-full xl:w-auto">
        <Plus /> Log Expense / Record
      </Button>
    </form>
  );
}
