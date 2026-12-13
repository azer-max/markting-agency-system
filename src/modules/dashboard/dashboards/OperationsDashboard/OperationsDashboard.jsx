import { useMemo } from "react";
import { Ban, Briefcase, CalendarClock, Clock, Flame, Gauge, GitBranch, Users } from "lucide-react";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { sortByUrgency, useCapacityMap, useDeadlineProjections, useProjectHealthMap, useTaskDrawer } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, isTaskOpen } from "@/services/engines";
import { formatDateTime, formatDuration, HOUR } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { AgencyAlerts } from "../../components/AgencyAlerts/AgencyAlerts";
import { EmergencyRail } from "@/components/tasks/EmergencyRail/EmergencyRail";
import { ProjectHealthPanel } from "../../components/ProjectHealthPanel/ProjectHealthPanel";
import { TeamCapacityPanel } from "../../components/TeamCapacityPanel/TeamCapacityPanel";
import "./OperationsDashboard.css";

/** PM view: delivery, blockers, workload and schedule slippage. */
export function OperationsDashboard() {
  const user = useRequiredUser();
  const tasks = useCollection("tasks");
  const projects = useCollection("projects");
  const health = useProjectHealthMap();
  const capacity = useCapacityMap();
  const projections = useDeadlineProjections();
  const { open } = useTaskDrawer();
  const { employee } = useLookups();
  const now = useNow();

  const myProjectIds = useMemo(() => projects.filter((p) => p.projectManagerId === user.id).map((p) => p.id), [projects, user.id]);

  const data = useMemo(() => {
    const openTasks = tasks.filter(isTaskOpen);
    const in48h = sortByUrgency(
      openTasks.filter((t) => new Date(t.dueAt).getTime() - now.getTime() < 48 * HOUR && new Date(t.dueAt) > now),
      now,
    );
    const slipping = openTasks
      .map((t) => ({ t, p: projections.get(t.id) }))
      .filter((x) => x.p && x.p.slipHours > 0.5)
      .sort((a, b) => b.p.slipHours - a.p.slipHours);
    const snaps = Array.from(capacity.values()).filter((s) => !s.onLeave);
    return {
      blocked: openTasks.filter((t) => t.status === "BLOCKED" || t.status === "WAITING"),
      overdue: openTasks.filter((t) => evaluateSla(t, now).state === "OVERDUE"),
      emergencies: openTasks.filter((t) => t.isEmergency || evaluateSla(t, now).state === "EMERGENCY"),
      in48h,
      slipping,
      overloaded: snaps.filter((s) => s.status === "OVERLOADED").length,
      utilization:
        snaps.reduce((a, s) => a + s.today.booked, 0) /
        Math.max(
          1,
          snaps.reduce((a, s) => a + s.today.capacity, 0),
        ),
      atRisk: projects.filter((p) => ["AT_RISK", "BLOCKED", "EMERGENCY"].includes(health.get(p.id)?.health ?? "")).length,
    };
  }, [tasks, projects, health, capacity, projections, now]);

  return (
    <div className="page">
      <MetricGrid columns={6}>
        <MetricCard
          label="Active projects"
          value={projects.filter((p) => p.status === "ACTIVE").length}
          icon={Briefcase}
          hint={`${myProjectIds.length} managed by you`}
          to="/projects"
        />
        <MetricCard label="Projects at risk" value={data.atRisk} icon={Gauge} tone={data.atRisk ? "warning" : "success"} to="/projects?health=risk" />
        <MetricCard
          label="Emergencies"
          value={data.emergencies.length}
          icon={Flame}
          tone={data.emergencies.length ? "emergency" : "success"}
          alert={data.emergencies.length > 0}
          to="/tasks?view=emergency"
        />
        <MetricCard label="Overdue" value={data.overdue.length} icon={Clock} tone={data.overdue.length ? "danger" : "success"} to="/tasks?view=overdue" />
        <MetricCard label="Blocked / waiting" value={data.blocked.length} icon={Ban} tone={data.blocked.length ? "orange" : "success"} to="/tasks?view=blocked" />
        <MetricCard
          label="Team utilisation"
          value={formatPercent(data.utilization)}
          icon={Users}
          tone={data.overloaded ? "warning" : "primary"}
          hint={`${data.overloaded} overloaded`}
          to="/team?view=capacity"
        />
      </MetricGrid>

      <EmergencyRail tasks={tasks} />

      <div className="layout-grid">
        <div className="span-8 stack">
          <ProjectHealthPanel />
          <Panel title="Due in the next 48 hours" icon={CalendarClock} flush link={{ to: "/calendar", label: "Calendar" }}>
            <TaskList tasks={data.in48h} limit={8} emptyTitle="No deadlines in the next 48 hours" />
          </Panel>
          <Panel title="Schedule slippage" subtitle="Projected finish vs plan, from the dependency engine" icon={GitBranch} flush>
            {data.slipping.length === 0 ? (
              <EmptyState compact title="No projected slippage" />
            ) : (
              <ul className="ops-slip">
                {data.slipping.slice(0, 6).map(({ t, p }) => (
                  <li key={t.id}>
                    <button type="button" className="ops-slip__row" onClick={() => open(t.id)}>
                      <span className="ops-slip__main">
                        <span className="truncate">{t.title}</span>
                        <span className="subtle truncate">
                          {t.assigneeId ? employee.get(t.assigneeId)?.name : "Unassigned"} · projected {formatDateTime(p.projectedFinish)}
                        </span>
                      </span>
                      <span className="ops-slip__delta mono">+{formatDuration(p.slipHours * HOUR)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="span-4 stack">
          <AgencyAlerts limit={6} />
          <TeamCapacityPanel />
          <Panel title="Blockers" icon={Ban} flush link={{ to: "/tasks?view=blocked", label: "All" }}>
            <TaskList tasks={data.blocked} limit={5} emptyTitle="No blockers" showStatus />
          </Panel>
        </div>
      </div>
    </div>
  );
}
