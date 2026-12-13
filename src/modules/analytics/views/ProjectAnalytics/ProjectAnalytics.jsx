import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Briefcase, CheckCircle2, Clock } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PROJECT_HEALTH } from "@/config/statuses";
import { useProjectProfitabilityMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useProjectHealthMap } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { toneColor } from "@/lib/theme";
import { isTaskOpen } from "@/services/engines";
import { toDate } from "@/utils/date";
import { formatCompactMoney } from "@/utils/format";
import { DonutChart } from "@/components/charts/DonutChart/DonutChart";
import { HealthBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";

export function ProjectAnalytics() {
  const { can } = usePermissions();
  const navigate = useNavigate();
  const projects = useCollection("projects");
  const tasks = useCollection("tasks");
  const health = useProjectHealthMap();
  const profit = useProjectProfitabilityMap();
  const { client } = useLookups();
  const now = useNow();
  const showMoney = can(P.FINANCE_PROFITABILITY);

  const rows = useMemo(
    () =>
      projects
        .filter((p) => !p.deletedAt && health.has(p.id))
        .map((p) => {
          const mine = tasks.filter((t) => t.projectId === p.id && !t.deletedAt);
          return {
            project: p,
            health: health.get(p.id),
            open: mine.filter(isTaskOpen).length,
            overdue: mine.filter((t) => isTaskOpen(t) && toDate(t.dueAt) < now).length,
            revisions: mine.reduce((a, t) => a + t.revisionCount, 0),
            profit: profit.get(p.id),
          };
        }),
    [projects, tasks, health, profit, now],
  );
  const active = rows.filter((r) => r.project.status === "ACTIVE");
  const count = (h) => active.filter((r) => r.health.health === h).length;
  const slices = Object.entries(PROJECT_HEALTH)
    .map(([key, h]) => ({ label: h.label, value: count(key), color: toneColor(h.tone) }))
    .filter((s) => s.value > 0);

  return (
    <div className="stack">
      <div className="layout-grid">
        <div className="span-8">
          <MetricGrid columns={4}>
            <MetricCard label="Active projects" value={active.length} icon={Briefcase} />
            <MetricCard label="On track" value={count("ON_TRACK")} icon={CheckCircle2} tone="success" />
            <MetricCard label="At risk / blocked" value={count("AT_RISK") + count("BLOCKED")} icon={AlertTriangle} tone="warning" />
            <MetricCard label="Overdue tasks" value={active.reduce((a, r) => a + r.overdue, 0)} icon={Clock} tone="danger" />
          </MetricGrid>
        </div>
        <Panel className="span-4" title="Health of active projects">
          <DonutChart slices={slices} size={130} center={<span className="mono">{active.length}</span>} />
        </Panel>
      </div>
      <Panel flush title="Delivery by project" subtitle="Progress vs. the schedule's expected progress">
        <DataTable
          rows={rows}
          getRowId={(r) => r.project.id}
          onRowClick={(r) => navigate(`/projects/${r.project.id}`)}
          caption="Project analytics"
          initialSort={{ key: "gap", dir: "asc" }}
          rowTone={(r) => (r.health.health === "EMERGENCY" ? "emergency" : r.health.health === "BLOCKED" ? "danger" : undefined)}
          columns={[
            {
              key: "name",
              header: "Project",
              primary: true,
              sortValue: (r) => r.project.name,
              render: (r) => (
                <span>
                  <strong>{r.project.name}</strong> <span className="subtle">· {client.get(r.project.clientId)?.companyName}</span>
                </span>
              ),
            },
            { key: "health", header: "Health", sortValue: (r) => r.health.health, render: (r) => <HealthBadge health={r.health.health} /> },
            {
              key: "progress",
              header: "Progress",
              width: "180px",
              sortValue: (r) => r.health.progress,
              render: (r) => <ProgressBar value={r.health.progress / 100} label={`${Math.round(r.health.progress)}%`} size="sm" />,
            },
            {
              key: "gap",
              header: "vs. plan",
              align: "right",
              sortValue: (r) => r.health.progress - r.health.expectedProgress,
              render: (r) => {
                const gap = Math.round(r.health.progress - r.health.expectedProgress);
                return <span className={gap < -10 ? "mono text-danger" : gap < 0 ? "mono text-warning" : "mono text-success"}>{gap > 0 ? `+${gap}` : gap} pts</span>;
              },
            },
            { key: "open", header: "Open", align: "right", sortValue: (r) => r.open, render: (r) => r.open },
            {
              key: "overdue",
              header: "Overdue",
              align: "right",
              sortValue: (r) => r.overdue,
              render: (r) => <span className={r.overdue ? "text-danger" : "subtle"}>{r.overdue}</span>,
            },
            { key: "rev", header: "Revisions", align: "right", hideOnMobile: true, sortValue: (r) => r.revisions, render: (r) => r.revisions },
            ...(showMoney
              ? [
                  {
                    key: "revenue",
                    header: "Revenue",
                    align: "right",
                    hideOnMobile: true,
                    sortValue: (r) => r.profit?.revenue ?? 0,
                    render: (r) => <span className="mono">{formatCompactMoney(r.profit?.revenue ?? 0)}</span>,
                  },
                  {
                    key: "margin",
                    header: "Margin",
                    align: "right",
                    sortValue: (r) => r.profit?.marginPct ?? 0,
                    render: (r) => <span className="mono">{r.profit?.revenue ? `${Math.round(r.profit.marginPct)}%` : "—"}</span>,
                  },
                ]
              : []),
          ]}
        />
      </Panel>
    </div>
  );
}
