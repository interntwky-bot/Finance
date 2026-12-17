import type { PaymentMethod } from "@/types";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "online", label: "Online payment" },
];

export function paymentMethodLabel(m?: PaymentMethod) {
  return PAYMENT_METHODS.find((p) => p.value === m)?.label;
}
