import {
  Briefcase,
  Car,
  Cog,
  Megaphone,
  PackageOpen,
  Server,
  Users,
  Landmark,
  HandCoins,
  Repeat,
  MessagesSquare,
  CircleDollarSign,
  type LucideIcon,
} from "lucide-react";
import type { TransactionType } from "@/types";

export interface CategoryDef {
  name: string;
  type: TransactionType;
  icon: LucideIcon;
  /** Tailwind classes for the small icon chip */
  chip: string;
  /** Hex used by charts */
  color: string;
}

export const CATEGORIES: CategoryDef[] = [
  { name: "Client Pitch / Event Prep", type: "expense", icon: Briefcase, chip: "bg-violet-50 text-violet-600", color: "#7a55ff" },
  { name: "Software & Hosting", type: "expense", icon: Server, chip: "bg-sky-50 text-sky-600", color: "#3b82f6" },
  { name: "Travel", type: "expense", icon: Car, chip: "bg-amber-50 text-amber-600", color: "#f59e0b" },
  { name: "Operations", type: "expense", icon: Cog, chip: "bg-slate-100 text-slate-600", color: "#64748b" },
  { name: "Marketing", type: "expense", icon: Megaphone, chip: "bg-pink-50 text-pink-600", color: "#ec4899" },
  { name: "Event Supplies", type: "expense", icon: PackageOpen, chip: "bg-emerald-50 text-emerald-600", color: "#10b981" },
  { name: "Freelancers", type: "expense", icon: Users, chip: "bg-indigo-50 text-indigo-600", color: "#6366f1" },
  { name: "Client Payment", type: "income", icon: HandCoins, chip: "bg-emerald-50 text-emerald-600", color: "#16a34a" },
  { name: "Retainer", type: "income", icon: Repeat, chip: "bg-teal-50 text-teal-600", color: "#0d9488" },
  { name: "Consultation", type: "income", icon: MessagesSquare, chip: "bg-cyan-50 text-cyan-700", color: "#0891b2" },
  { name: "Other Income", type: "income", icon: Landmark, chip: "bg-lime-50 text-lime-700", color: "#65a30d" },
];

const FALLBACK: CategoryDef = {
  name: "Other",
  type: "expense",
  icon: CircleDollarSign,
  chip: "bg-slate-100 text-slate-600",
  color: "#94a3b8",
};

export function getCategory(name: string): CategoryDef {
  return CATEGORIES.find((c) => c.name === name) ?? { ...FALLBACK, name };
}

export function categoriesFor(type: TransactionType) {
  return CATEGORIES.filter((c) => c.type === type);
}
