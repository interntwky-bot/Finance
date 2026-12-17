import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import type { Client, ClientType } from "@/types";

interface FormState {
  name: string;
  type: ClientType;
  retainerAmount: string;
  contactName: string;
  email: string;
  phone: string;
  notes: string;
}

function initial(c?: Client): FormState {
  return {
    name: c?.name ?? "",
    type: c?.type ?? "retainer",
    retainerAmount: c?.retainerAmount ? String(c.retainerAmount) : "",
    contactName: c?.contactName ?? "",
    email: c?.email ?? "",
    phone: c?.phone ?? "",
    notes: c?.notes ?? "",
  };
}

export function ClientModal({
  open,
  client,
  onClose,
  onSaved,
}: {
  open: boolean;
  client?: Client;
  onClose: () => void;
  onSaved?: (c: Client) => void;
}) {
  const { addClient, updateClient } = useFinance();
  const { toast } = useUI();
  const [form, setForm] = useState<FormState>(() => initial(client));
  const [errors, setErrors] = useState<Partial<Record<"name" | "retainerAmount" | "email", string>>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(initial(client));
      setErrors({});
    }
  }, [open, client]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = "Enter the client name";
    const amount = form.retainerAmount ? Number(form.retainerAmount.replace(/,/g, "")) : undefined;
    if (form.type === "retainer" && (!amount || amount <= 0)) e.retainerAmount = "Enter the monthly retainer amount";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email";
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;

    const input = {
      name: form.name.trim(),
      type: form.type,
      retainerAmount: form.type === "retainer" ? amount : undefined,
      contactName: form.contactName.trim() || undefined,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };
    setSaving(true);
    try {
      const saved = client ? await updateClient(client.id, input) : await addClient({ ...input, active: true });
      toast(client ? "Client updated" : "Client added");
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="sm:max-w-[560px]"
      title={client ? "Edit Client" : "Add Client"}
      initialFocusSelector="#client-name"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="client-form" disabled={saving}>
            {saving ? "Saving…" : "Save Client"}
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="client-name">Client name</Label>
          <Input id="client-name" value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} maxLength={120} />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div className={form.type === "retainer" ? "" : "sm:col-span-2"}>
          <Label>Type</Label>
          <Segmented
            name="Client type"
            value={form.type}
            onChange={(v) => set("type", v)}
            options={[
              { value: "retainer", label: "Retainer" },
              { value: "project", label: "Project" },
              { value: "consultation", label: "Consult." },
            ]}
          />
        </div>
        {form.type === "retainer" && (
          <div>
            <Label htmlFor="client-retainer">Monthly retainer (LKR)</Label>
            <Input
              id="client-retainer"
              inputMode="decimal"
              className="tabular"
              value={form.retainerAmount}
              onChange={(e) => set("retainerAmount", e.target.value.replace(/[^\d.,]/g, ""))}
              aria-invalid={!!errors.retainerAmount}
            />
            <FieldError>{errors.retainerAmount}</FieldError>
          </div>
        )}
        <div>
          <Label htmlFor="client-contact">Contact person</Label>
          <Input id="client-contact" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} maxLength={120} />
        </div>
        <div>
          <Label htmlFor="client-phone">Phone</Label>
          <Input id="client-phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={40} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="client-email">Email</Label>
          <Input id="client-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} />
          <FieldError>{errors.email}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="client-notes">Notes</Label>
          <Textarea id="client-notes" rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={500} />
        </div>
      </form>
    </Dialog>
  );
}
