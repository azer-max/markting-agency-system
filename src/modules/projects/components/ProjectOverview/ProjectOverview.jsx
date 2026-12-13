import { AlertOctagon, AlertTriangle, Ban, CheckCircle2, ListChecks } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { isTaskOpen } from "@/services/engines";
import { formatDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { HealthBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import { ProgressBar } from "@/components/ui/Progress/Progress";
import "./ProjectOverview.css";

export function ProjectOverview({ project, health, tasks }) {
  const { can } = usePermissions();
  const { employee, client } = useLookups();
  const open = tasks.filter(isTaskOpen);
  const behind = health.expectedProgress - health.progress;

  return (
    <div className="stack">
      <MetricGrid columns={5}>
        <MetricCard label="Progress" value={`${health.progress}%`} icon={CheckCircle2} tone={behind > 15 ? "warning" : "success"} hint={`${health.expectedProgress}% expected by today`} />
        <MetricCard label="Open tasks" value={open.length} icon={ListChecks} />
        <MetricCard label="Overdue" value={health.overdue} icon={AlertTriangle} tone={health.overdue ? "danger" : "success"} alert={health.overdue > 0} />
        <MetricCard label="Blocked" value={health.blocked} icon={Ban} tone={health.blocked ? "orange" : "success"} />
        <MetricCard label="Emergencies" value={health.emergencies} icon={AlertOctagon} tone={health.emergencies ? "emergency" : "success"} alert={health.emergencies > 0} />
      </MetricGrid>
      <div className="layout-grid">
        <div className="span-8 stack">
          <Panel title="Schedule">
            <div className="project-overview__progress">
              <div>
                <span className="subtle">Actual</span>
                <ProgressBar value={health.progress / 100} label={`${health.progress}%`} tone={behind > 15 ? "warning" : "success"} />
              </div>
              <div>
                <span className="subtle">Expected by today</span>
                <ProgressBar value={health.expectedProgress / 100} label={`${health.expectedProgress}%`} tone="neutral" />
              </div>
            </div>
          </Panel>
          <Panel title="Open work" subtitle="Most urgent first" flush>
            <TaskList tasks={open} limit={10} emptyTitle="No open tasks" />
          </Panel>
        </div>
        <div className="span-4 stack">
          <Panel title="Health" actions={<HealthBadge health={health.health} />}>
            {health.reasons.length ? (
              <ul className="project-overview__reasons">
                {health.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p className="subtle">No risks detected. Delivery is on schedule.</p>
            )}
          </Panel>
          <Panel title="Details">
            <DefinitionList
              columns={1}
              items={[
                { label: "Client", value: client.get(project.clientId)?.companyName },
                { label: "Project manager", value: employee.get(project.projectManagerId)?.name },
                { label: "Account manager", value: employee.get(project.accountManagerId)?.name },
                { label: "Dates", value: `${formatDate(project.startDate)} → ${formatDate(project.endDate)}` },
                ...(can(P.FINANCE_PROFITABILITY) || can(P.QUOTES_VIEW)
                  ? [
                      { label: "Budget", value: formatMoney(project.budget) },
                      { label: "Revenue", value: formatMoney(project.revenue) },
                      { label: "Estimated cost", value: formatMoney(project.estimatedCost) },
                    ]
                  : []),
              ]}
            />
          </Panel>
          {project.description && (
            <Panel title="Scope">
              <p className="project-overview__description">{project.description}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
