import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { PERMISSIONS as P } from "@/config/permissions";
import { ROLES } from "@/config/roles";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { isTaskDone, isTaskOpen } from "@/services/engines";
import { formatHours } from "@/utils/date";
import { CapacityStatusBadge } from "@/components/indicators/CapacityBar/CapacityBar";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Panel } from "@/components/ui/Panel/Panel";

/** Everyone on the project (assigned team + task assignees) with their load. */
export function ProjectTeam({ project, tasks }) {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const { employee } = useLookups();
  const capacity = useCapacityMap();
  const timeEntries = useCollection("timeEntries");

  const rows = useMemo(() => {
    const ids = new Set([project.projectManagerId, project.accountManagerId, ...project.teamIds, ...tasks.map((t) => t.assigneeId).filter(Boolean)]);
    return Array.from(ids)
      .map((id) => employee.get(id))
      .filter(Boolean)
      .map((e) => {
        const mine = tasks.filter((t) => t.assigneeId === e.id);
        return {
          employee: e,
          open: mine.filter(isTaskOpen).length,
          done: mine.filter(isTaskDone).length,
          hours: timeEntries.filter((te) => te.employeeId === e.id && te.projectId === project.id).reduce((acc, te) => acc + te.hours, 0),
          role: e.id === project.projectManagerId ? "Project manager" : e.id === project.accountManagerId ? "Account manager" : ROLES[e.role].label,
        };
      });
  }, [project, tasks, employee, timeEntries]);

  return (
    <Panel flush title={`Team · ${rows.length}`}>
      <DataTable
        rows={rows}
        getRowId={(r) => r.employee.id}
        onRowClick={can(P.TEAM_VIEW) ? (r) => navigate(`/team/${r.employee.id}`) : undefined}
        caption="Project team"
        columns={[
          {
            key: "name",
            header: "Member",
            primary: true,
            sortValue: (r) => r.employee.name,
            render: (r) => <PersonLabel id={r.employee.id} name={r.employee.name} subtitle={r.employee.title} />,
          },
          { key: "role", header: "Project role", render: (r) => <span className="muted">{r.role}</span> },
          { key: "open", header: "Open tasks", align: "right", sortValue: (r) => r.open, render: (r) => r.open },
          { key: "done", header: "Completed", align: "right", sortValue: (r) => r.done, render: (r) => r.done },
          { key: "hours", header: "Hours logged", align: "right", sortValue: (r) => r.hours, render: (r) => <span className="mono">{formatHours(r.hours)}</span> },
          ...(can(P.CAPACITY_VIEW) ? [{ key: "capacity", header: "Capacity", render: (r) => (capacity.get(r.employee.id) ? <CapacityStatusBadge snapshot={capacity.get(r.employee.id)} /> : "—") }] : []),
        ]}
      />
    </Panel>
  );
}
