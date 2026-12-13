import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, LayoutGrid, List, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PROJECT_HEALTH, PROJECT_STATUSES } from "@/config/statuses";
import { useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useProjectHealthMap } from "@/hooks/useInsights";
import { useVisibleProjects } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { isLowMargin } from "@/services/engines";
import { formatShortDate } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { ProjectCard } from "@/components/cards/ProjectCard/ProjectCard";
import { HealthBadge, PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import "./ProjectsPage.css";

const HEALTH_ORDER = { EMERGENCY: 0, BLOCKED: 1, AT_RISK: 2, ON_TRACK: 3, COMPLETED: 4, CANCELLED: 5 };

export default function ProjectsPage() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const projects = useVisibleProjects();
  const health = useProjectHealthMap();
  const profit = useProjectProfitabilityMap();
  const { client, employee } = useLookups();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [healthFilter, setHealthFilter] = useState("");
  const [view, setView] = useState("cards");
  const showProfit = can(P.FINANCE_PROFITABILITY);

  const filtered = projects
    .filter(
      (p) =>
        (!status || p.status === status) &&
        (!healthFilter || health.get(p.id)?.health === healthFilter) &&
        (!query || `${p.name} ${p.code} ${client.get(p.clientId)?.companyName}`.toLowerCase().includes(query.toLowerCase())),
    )
    .sort((a, b) => HEALTH_ORDER[health.get(a.id)?.health] - HEALTH_ORDER[health.get(b.id)?.health]);

  const active = projects.filter((p) => p.status === "ACTIVE");
  const countHealth = (h) => active.filter((p) => health.get(p.id)?.health === h).length;
  const lowMargin = showProfit ? active.filter((p) => isLowMargin(profit.get(p.id))).length : 0;

  return (
    <div className="page">
      <PageHeader
        title="Projects"
        description={`${active.length} active projects`}
        actions={
          can(P.PROJECTS_MANAGE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createProject" })}>
              New project
            </Button>
          )
        }
      />
      <MetricGrid columns={showProfit ? 5 : 4}>
        <MetricCard label="On track" value={countHealth("ON_TRACK")} tone="success" />
        <MetricCard label="At risk" value={countHealth("AT_RISK")} tone="warning" alert={countHealth("AT_RISK") > 0} />
        <MetricCard label="Blocked" value={countHealth("BLOCKED")} tone="orange" alert={countHealth("BLOCKED") > 0} />
        <MetricCard label="Emergency" value={countHealth("EMERGENCY")} tone="emergency" alert={countHealth("EMERGENCY") > 0} />
        {showProfit && <MetricCard label="Low margin" value={lowMargin} tone={lowMargin ? "warning" : "success"} hint="Below target gross margin" />}
      </MetricGrid>

      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search projects, codes, clients…" label="Search projects" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.entries(PROJECT_STATUSES).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </Select>
        <Select value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)} aria-label="Filter by health">
          <option value="">Any health</option>
          {Object.entries(PROJECT_HEALTH).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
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
        <EmptyState icon={Briefcase} title="No projects match" description="Adjust the filters or create a new project." />
      ) : view === "cards" ? (
        <div className="card-grid">
          {filtered.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              clientName={client.get(p.clientId)?.companyName ?? ""}
              health={health.get(p.id)}
              team={p.teamIds.map((id) => employee.get(id)).filter(Boolean)}
              profit={showProfit ? profit.get(p.id) : undefined}
            />
          ))}
        </div>
      ) : (
        <DataTable
          rows={filtered}
          getRowId={(p) => p.id}
          onRowClick={(p) => navigate(`/projects/${p.id}`)}
          caption="Projects"
          rowTone={(p) => (health.get(p.id)?.health === "EMERGENCY" ? "emergency" : health.get(p.id)?.health === "BLOCKED" ? "warning" : null)}
          columns={[
            {
              key: "name",
              header: "Project",
              primary: true,
              sortValue: (p) => p.name,
              render: (p) => (
                <span className="projects-name">
                  <span className="mono subtle">{p.code}</span>
                  <strong>{p.name}</strong>
                </span>
              ),
            },
            { key: "client", header: "Client", sortValue: (p) => client.get(p.clientId)?.companyName ?? "", render: (p) => client.get(p.clientId)?.companyName },
            { key: "pm", header: "PM", hideOnMobile: true, render: (p) => <Avatar id={p.projectManagerId} name={employee.get(p.projectManagerId)?.name ?? "?"} size="xs" /> },
            { key: "priority", header: "Priority", hideOnMobile: true, render: (p) => <PriorityBadge priority={p.priority} compact /> },
            {
              key: "progress",
              header: "Progress",
              width: "140px",
              sortValue: (p) => health.get(p.id)?.progress ?? 0,
              render: (p) => <ProgressBar value={(health.get(p.id)?.progress ?? 0) / 100} label={`${health.get(p.id)?.progress ?? 0}%`} size="sm" />,
            },
            { key: "end", header: "End", sortValue: (p) => p.endDate, render: (p) => formatShortDate(p.endDate) },
            ...(showProfit
              ? [
                  { key: "revenue", header: "Revenue", align: "right", sortValue: (p) => p.revenue, render: (p) => <span className="mono">{formatCompactMoney(p.revenue)}</span> },
                  {
                    key: "margin",
                    header: "Margin",
                    align: "right",
                    sortValue: (p) => profit.get(p.id)?.marginPct ?? 0,
                    render: (p) => <span className={isLowMargin(profit.get(p.id)) ? "text-warning" : "text-success"}>{Math.round(profit.get(p.id)?.marginPct ?? 0)}%</span>,
                  },
                ]
              : []),
            { key: "health", header: "Health", sortValue: (p) => HEALTH_ORDER[health.get(p.id)?.health], render: (p) => <HealthBadge health={health.get(p.id)?.health} /> },
            { key: "status", header: "Status", hideOnMobile: true, render: (p) => <StatusBadge map={PROJECT_STATUSES} value={p.status} /> },
          ]}
        />
      )}
    </div>
  );
}
