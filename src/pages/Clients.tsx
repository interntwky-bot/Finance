import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, FileText, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { ClientModal } from "@/components/ClientModal";
import { ClientTypeBadge } from "@/components/ClientTypeBadge";
import { formatDate } from "@/lib/dates";
import { summarizeClient } from "@/lib/finance";
import { cn, formatLKR, initials } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import type { ClientType } from "@/types";

type SortKey = "name" | "outstanding" | "received";

export default function Clients() {
  const { clients, transactions, settings } = useFinance();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ClientType | "all">("all");
  const [showArchived, setShowArchived] = useState(false);
  const [sort, setSort] = useState<SortKey>("outstanding");
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => (showArchived ? true : c.active))
      .filter((c) => type === "all" || c.type === type)
      .filter((c) => !q || `${c.name} ${c.contactName ?? ""} ${c.email ?? ""}`.toLowerCase().includes(q))
      .map((c) => ({ client: c, s: summarizeClient(c.id, transactions, settings.overdueAfterDays) }))
      .sort((a, b) =>
        sort === "name"
          ? a.client.name.localeCompare(b.client.name)
          : sort === "received"
            ? b.s.received - a.s.received
            : b.s.outstanding - a.s.outstanding || a.client.name.localeCompare(b.client.name),
      );
  }, [clients, transactions, settings.overdueAfterDays, search, type, showArchived, sort]);

  const totals = useMemo(() => {
    let received = 0;
    let outstanding = 0;
    let external = 0;
    let owing = 0;
    for (const c of clients) {
      const s = summarizeClient(c.id, transactions, settings.overdueAfterDays);
      received += s.received;
      outstanding += s.outstanding;
      external += s.externalCosts;
      if (s.outstanding > 0) owing++;
    }
    return { received, outstanding, external, owing, active: clients.filter((c) => c.active).length };
  }, [clients, transactions, settings.overdueAfterDays]);

  const archivedCount = clients.filter((c) => !c.active).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        subtitle="Every client’s payments, outstanding amounts and project costs in one place."
        actions={
          <>
            <Link
              to="/reports/clients"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-slate-300 hover:bg-slate-50"
            >
              <FileText className="size-4" /> Client Reports
            </Link>
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add Client
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {[
          { label: "Active clients", value: String(totals.active), cls: "bg-tile-blue" },
          { label: "Received from clients", value: formatLKR(totals.received), cls: "bg-tile-green" },
          {
            label: "Outstanding",
            value: formatLKR(totals.outstanding),
            cls: "bg-tile-orange",
            foot: `${totals.owing} client${totals.owing === 1 ? "" : "s"} owe money`,
          },
          { label: "External costs (client work)", value: formatLKR(totals.external), cls: "bg-tile-pink" },
        ].map((k) => (
          <div key={k.label} className={cn("rounded-2xl p-4 sm:p-5", k.cls)}>
            <p className="text-xs font-semibold text-slate-600">{k.label}</p>
            <p className="tabular mt-2 truncate text-lg font-bold tracking-tight sm:text-xl">{k.value}</p>
            {k.foot && <p className="mt-1 text-xs text-slate-600">{k.foot}</p>}
          </div>
        ))}
      </section>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-2.5 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_170px_190px]">
          <div className="relative col-span-2 md:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <Input
              type="search"
              placeholder="Search clients…"
              aria-label="Search clients"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select aria-label="Client type" value={type} onChange={(e) => setType(e.target.value as ClientType | "all")}>
            <option value="all">All types</option>
            <option value="retainer">Retainers</option>
            <option value="project">Projects</option>
            <option value="consultation">Consultations</option>
          </Select>
          <Select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="outstanding">Sort: Outstanding</option>
            <option value="received">Sort: Received</option>
            <option value="name">Sort: Name</option>
          </Select>
          {archivedCount > 0 && (
            <label className="col-span-2 flex items-center gap-2 text-xs font-medium text-muted md:col-span-3">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="accent-brand-600" />
              Show {archivedCount} archived
            </label>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="border-t border-line px-6 py-14 text-center text-sm text-muted">No clients match.</p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left">
                <thead>
                  <tr className="border-y border-line bg-slate-50/70 text-[11px] font-semibold tracking-wide text-muted uppercase">
                    <th className="py-2.5 pr-3 pl-5">Client</th>
                    <th className="px-3 py-2.5 text-right">Retainer / mo</th>
                    <th className="px-3 py-2.5 text-right">Received</th>
                    <th className="px-3 py-2.5 text-right">Outstanding</th>
                    <th className="px-3 py-2.5 text-right">External costs</th>
                    <th className="px-3 py-2.5">Last payment</th>
                    <th className="py-2.5 pr-5 pl-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ client: c, s }) => (
                    <tr
                      key={c.id}
                      onClick={() => navigate(`/clients/${c.id}`)}
                      className={cn("cursor-pointer transition-colors hover:bg-slate-50/70", !c.active && "opacity-60")}
                    >
                      <td className="py-3 pr-3 pl-5">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-xs font-bold text-brand-700">
                            {initials(c.name)}
                          </span>
                          <div className="min-w-0">
                            <Link to={`/clients/${c.id}`} onClick={(e) => e.stopPropagation()} className="block truncate font-semibold text-ink hover:underline">
                              {c.name}
                            </Link>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <ClientTypeBadge type={c.type} />
                              {!c.active && <span className="text-[11px] font-medium text-muted">Archived</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="tabular px-3 py-3 text-right text-slate-600">{c.retainerAmount ? formatLKR(c.retainerAmount).replace("LKR ", "") : "—"}</td>
                      <td className="tabular px-3 py-3 text-right font-semibold text-emerald-700">{formatLKR(s.received).replace("LKR ", "")}</td>
                      <td className="px-3 py-3 text-right">
                        {s.outstanding > 0 ? (
                          <div>
                            <span className="tabular font-semibold text-orange-700">{formatLKR(s.outstanding).replace("LKR ", "")}</span>
                            <p className="text-[11px] text-muted">
                              {s.outstandingCount} item{s.outstandingCount === 1 ? "" : "s"}
                              {s.overdueCount > 0 && <span className="font-semibold text-red-600"> · {s.overdueCount} overdue</span>}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-emerald-600">Settled</span>
                        )}
                      </td>
                      <td className="tabular px-3 py-3 text-right text-slate-600">{s.externalCosts ? formatLKR(s.externalCosts).replace("LKR ", "") : "—"}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-slate-600">{s.lastPaymentDate ? formatDate(s.lastPaymentDate) : "—"}</td>
                      <td className="py-3 pr-5 pl-3 text-right">
                        <ChevronRight className="ml-auto size-4 text-muted" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line border-t border-line md:hidden">
              {rows.map(({ client: c, s }) => (
                <li key={c.id}>
                  <Link to={`/clients/${c.id}`} className={cn("flex items-center gap-3 px-4 py-3.5", !c.active && "opacity-60")}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-xs font-bold text-brand-700">{initials(c.name)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-ink">{c.name}</p>
                        <ClientTypeBadge type={c.type} />
                      </div>
                      <p className="tabular mt-0.5 text-xs text-muted">
                        Received <span className="font-semibold text-emerald-700">{formatLKR(s.received, { compact: true })}</span>
                        {s.outstanding > 0 && (
                          <>
                            {" · "}Owes <span className="font-semibold text-orange-700">{formatLKR(s.outstanding, { compact: true })}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ClientModal open={adding} onClose={() => setAdding(false)} onSaved={(c) => navigate(`/clients/${c.id}`)} />
    </div>
  );
}
