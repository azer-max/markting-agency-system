import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, LayoutGrid, List, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { CLIENT_STATUSES } from "@/config/statuses";
import { useClientProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useInvoiceSummaries, useVisibleTasks } from "@/hooks/useInsights";
import { useVisibleClients } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { isTaskOpen } from "@/services/engines";
import { formatCompactMoney } from "@/utils/format";
import { ClientCard } from "@/components/cards/ClientCard/ClientCard";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import "./ClientsPage.css";

export default function ClientsPage() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const clients = useVisibleClients();
  const projects = useCollection("projects");
  const tasks = useVisibleTasks();
  const invoices = useCollection("invoices");
  const summaries = useInvoiceSummaries();
  const profit = useClientProfitabilityMap();
  const { employee } = useLookups();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [am, setAm] = useState("");
  const [view, setView] = useState("cards");

  const showMoney = can(P.INVOICES_VIEW);
  const showProfit = can(P.FINANCE_PROFITABILITY);

  const stats = useMemo(() => {
    const map = new Map();
    clients.forEach((c) =>
      map.set(c.id, {
        projects: projects.filter((p) => p.clientId === c.id && p.status === "ACTIVE").length,
        tasks: tasks.filter((t) => t.clientId === c.id && isTaskOpen(t)).length,
        balance: invoices.filter((i) => i.clientId === c.id).reduce((acc, i) => acc + (summaries.get(i.id)?.balance ?? 0), 0),
      }),
    );
    return map;
  }, [clients, projects, tasks, invoices, summaries]);

  const filtered = clients.filter(
    (c) =>
      (!query || `${c.companyName} ${c.industry} ${c.city} ${c.primaryContact.name}`.toLowerCase().includes(query.toLowerCase())) &&
      (!status || c.status === status) &&
      (!am || c.accountManagerId === am),
  );
  const managers = Array.from(new Set(clients.map((c) => c.accountManagerId)))
    .map((id) => employee.get(id))
    .filter(Boolean);

  return (
    <div className="page">
      <PageHeader
        title="Clients"
        description={`${clients.filter((c) => c.status === "ACTIVE").length} active · ${clients.length} total`}
        actions={
          can(P.CLIENTS_MANAGE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createClient" })}>
              Add client
            </Button>
          )
        }
      />
      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search clients, industry, contact…" label="Search clients" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.keys(CLIENT_STATUSES).map((s) => (
            <option key={s} value={s}>
              {CLIENT_STATUSES[s].label}
            </option>
          ))}
        </Select>
        <Select value={am} onChange={(e) => setAm(e.target.value)} aria-label="Filter by account manager">
          <option value="">All account managers</option>
          {managers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
        <span className="toolbar__spacer" />
        <Tabs
          variant="segmented"
          value={view}
          onChange={setView}
          ariaLabel="View"
          items={[
            { key: "cards", label: "Cards", icon: LayoutGrid },
            { key: "table", label: "Table", icon: List },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Building2} title="No clients match" description="Try a different search or filter." />
      ) : view === "cards" ? (
        <div className="card-grid">
          {filtered.map((c) => (
            <ClientCard
              key={c.id}
              client={c}
              accountManager={employee.get(c.accountManagerId)}
              activeProjects={stats.get(c.id)?.projects ?? 0}
              openTasks={stats.get(c.id)?.tasks ?? 0}
              balance={showMoney ? stats.get(c.id)?.balance : undefined}
              profit={showProfit ? profit.get(c.id) : undefined}
            />
          ))}
        </div>
      ) : (
        <DataTable
          rows={filtered}
          getRowId={(c) => c.id}
          onRowClick={(c) => navigate(`/clients/${c.id}`)}
          caption="Clients"
          columns={[
            { key: "name", header: "Client", primary: true, sortValue: (c) => c.companyName, render: (c) => <strong>{c.companyName}</strong> },
            { key: "industry", header: "Industry", hideOnMobile: true, render: (c) => <span className="muted">{c.industry}</span> },
            {
              key: "am",
              header: "Account manager",
              render: (c) => (
                <span className="clients-am">
                  <Avatar id={c.accountManagerId} name={employee.get(c.accountManagerId)?.name ?? "?"} size="xs" />
                  {employee.get(c.accountManagerId)?.name}
                </span>
              ),
            },
            { key: "contract", header: "Contract", hideOnMobile: true, render: (c) => <span className="muted">{c.contractType.toLowerCase()}</span> },
            {
              key: "retainer",
              header: "Retainer",
              align: "right",
              sortValue: (c) => c.monthlyRetainer,
              render: (c) => <span className="mono">{c.monthlyRetainer ? formatCompactMoney(c.monthlyRetainer) : "—"}</span>,
            },
            { key: "projects", header: "Projects", align: "right", sortValue: (c) => stats.get(c.id)?.projects ?? 0, render: (c) => stats.get(c.id)?.projects },
            { key: "tasks", header: "Open tasks", align: "right", sortValue: (c) => stats.get(c.id)?.tasks ?? 0, render: (c) => stats.get(c.id)?.tasks },
            ...(showMoney
              ? [
                  {
                    key: "balance",
                    header: "Balance",
                    align: "right",
                    sortValue: (c) => stats.get(c.id)?.balance ?? 0,
                    render: (c) => <span className="mono">{formatCompactMoney(stats.get(c.id)?.balance ?? 0)}</span>,
                  },
                ]
              : []),
            ...(showProfit
              ? [
                  {
                    key: "margin",
                    header: "Margin (90d)",
                    align: "right",
                    sortValue: (c) => profit.get(c.id)?.marginPct ?? 0,
                    render: (c) => (profit.get(c.id)?.revenue ? `${Math.round(profit.get(c.id).marginPct)}%` : "—"),
                  },
                ]
              : []),
            { key: "status", header: "Status", sortValue: (c) => c.status, render: (c) => <StatusBadge map={CLIENT_STATUSES} value={c.status} /> },
          ]}
        />
      )}
    </div>
  );
}
