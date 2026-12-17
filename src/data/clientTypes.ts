import type { ClientType } from "@/types";

export const CLIENT_TYPES: { value: ClientType; label: string; badge: string }[] = [
  { value: "retainer", label: "Retainer", badge: "bg-teal-50 text-teal-700 ring-teal-600/15" },
  { value: "project", label: "Project", badge: "bg-violet-50 text-violet-700 ring-violet-600/15" },
  { value: "consultation", label: "Consultation", badge: "bg-cyan-50 text-cyan-700 ring-cyan-600/15" },
];

export function clientTypeMeta(t: ClientType) {
  return CLIENT_TYPES.find((c) => c.value === t) ?? CLIENT_TYPES[1]!;
}
