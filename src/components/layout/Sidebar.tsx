import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Settings,
  Scale,
  Wallet,
  Building2,
  BookOpen,
  ChevronsLeft,
  LogOut,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/store/AuthContext";
import { useUI } from "@/store/UIContext";
import { cn, initials } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src="/logo.png"
        alt="They Will Know You"
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-xl ring-1 ring-snow/15"
      />
      {!collapsed && (
        <span className="leading-tight">
          <span className="block text-[15px] font-bold tracking-wide text-snow">TWKY</span>
          <span className="block text-[11px] font-medium text-snow/45">Finance</span>
        </span>
      )}
    </div>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { stats } = useFinance();
  const { user, signOut } = useAuth();
  const { toast } = useUI();

  const main: NavItem[] = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
    { to: "/payments", label: "Payments", icon: Wallet, badge: stats.pendingCount || undefined },
    { to: "/clients", label: "Clients", icon: Building2 },
    { to: "/reports", label: "Reports", icon: PieChart },
    { to: "/settings", label: "Settings", icon: Settings },
  ];
  const tools: NavItem[] = [
    { to: "/cost-comparison", label: "Cost Comparison", icon: Scale },
    { to: "/guide", label: "Guide", icon: BookOpen },
  ];

  // On mobile the drawer is always expanded.
  const isCollapsed = collapsed && !mobileOpen;

  const renderItem = (item: NavItem) => (
    <li key={item.to}>
      <NavLink
        to={item.to}
        end={item.to === "/"}
        onClick={onCloseMobile}
        title={isCollapsed ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-colors",
            isCollapsed && "justify-center px-0",
            isActive ? "bg-brand-600 text-snow shadow-lg shadow-brand-900/40" : "text-snow/60 hover:bg-snow/[0.06] hover:text-snow",
          )
        }
      >
        <item.icon className="size-[18px] shrink-0" />
        {!isCollapsed && <span className="truncate">{item.label}</span>}
        {item.badge !== undefined &&
          (isCollapsed ? (
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-orange-400 ring-2 ring-navy-900" />
          ) : (
            <span className="tabular ml-auto rounded-full bg-orange-400/90 px-1.5 text-[10px] leading-[18px] font-bold text-navy-950">
              {item.badge}
            </span>
          ))}
      </NavLink>
    </li>
  );

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-navy-950/50 transition-opacity lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onCloseMobile}
        aria-hidden
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-navy-900 transition-[transform,width] duration-200",
          "w-[260px] lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          isCollapsed ? "lg:w-[76px]" : "lg:w-[248px]",
        )}
        aria-label="Main navigation"
      >
        <div className={cn("flex h-[72px] shrink-0 items-center justify-between px-5", isCollapsed && "justify-center px-0")}>
          <Logo collapsed={isCollapsed} />
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-snow/60 hover:bg-snow/10 hover:text-snow lg:hidden"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pt-2">
          {!isCollapsed && <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.12em] text-snow/35 uppercase">Menu</p>}
          <ul className="space-y-1">{main.map(renderItem)}</ul>
          <div className="my-4 h-px bg-snow/[0.07]" />
          {!isCollapsed && <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.12em] text-snow/35 uppercase">Planning & help</p>}
          <ul className="space-y-1">{tools.map(renderItem)}</ul>
        </nav>

        <div className="hidden px-3 pb-2 lg:block">
          <button
            onClick={onToggleCollapsed}
            className={cn(
              "flex h-9 w-full items-center gap-3 rounded-xl px-3 text-xs font-medium text-snow/45 hover:bg-snow/[0.06] hover:text-snow",
              isCollapsed && "justify-center px-0",
            )}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <ChevronsLeft className={cn("size-4 transition-transform", isCollapsed && "rotate-180")} />
            {!isCollapsed && "Collapse"}
          </button>
        </div>

        <div className="border-t border-snow/[0.07] p-3">
          <div className={cn("flex items-center gap-3 rounded-xl bg-snow/[0.05] p-2.5", isCollapsed && "justify-center bg-transparent p-1")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-200 text-xs font-bold text-brand-800">
              {initials(user.name)}
            </span>
            {!isCollapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-snow">{user.name}</p>
                  <p className="truncate text-[11px] text-snow/45">{user.role}</p>
                </div>
              </>
            )}
          </div>
          <button
            onClick={() => signOut().catch((e: Error) => toast(e.message, "error"))}
            className={cn(
              "mt-2 flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-semibold text-snow/70 hover:bg-red-500/15 hover:text-red-300",
              isCollapsed && "justify-center px-0",
            )}
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="size-4" />
            {!isCollapsed && "Log out"}
          </button>
        </div>
      </aside>
    </>
  );
}
