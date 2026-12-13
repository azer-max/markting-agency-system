import { Link } from "react-router-dom";
import { Gauge, ListChecks, UserRound } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { useCollection, useEntity, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { useCapacityMap } from "@/hooks/useInsights";
import { isTaskOpen } from "@/services/engines";
import { formatDate, formatHours } from "@/utils/date";
import { WeekCapacity } from "@/components/indicators/CapacityBar/CapacityBar";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Avatar, PersonLabel } from "@/components/ui/Avatar/Avatar";
import { DefinitionList, Panel } from "@/components/ui/Panel/Panel";
import "./EmployeeOverview.css";

export function EmployeeOverview({ employee, tasks }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const department = useEntity("departments", employee.departmentId);
  const employees = useCollection("employees");
  const capacity = useCapacityMap().get(employee.id);
  const { employee: lookup } = useLookups();
  const manager = employee.managerId ? lookup.get(employee.managerId) : null;
  const reports = employees.filter((e) => e.managerId === employee.id && e.status !== "INACTIVE");
  const open = tasks.filter(isTaskOpen);
  const showCapacity = capacity && (user.id === employee.id || can(P.CAPACITY_VIEW));

  return (
    <div className="layout-grid">
      <div className="span-8 stack">
        <Panel title="Current work" subtitle={`${open.length} open tasks`} icon={ListChecks} flush>
          <TaskList tasks={open} showAssignee={false} limit={10} emptyTitle="No open tasks" />
        </Panel>
        {showCapacity && (
          <Panel title="Capacity" subtitle={`${formatHours(capacity.weeklyAvailable)} free over the next ${capacity.week.length} working days`} icon={Gauge}>
            <WeekCapacity snapshot={capacity} />
          </Panel>
        )}
      </div>
      <div className="span-4 stack">
        <Panel title="Profile" icon={UserRound}>
          <div className="employee-overview__identity">
            <Avatar id={employee.id} name={employee.name} size="xl" status={employee.status === "ON_LEAVE" ? "leave" : null} />
            <span>
              <strong>{employee.name}</strong>
              <span className="subtle">{employee.title}</span>
            </span>
          </div>
          <DefinitionList
            columns={1}
            items={[
              { label: "Department", value: department?.name ?? "—" },
              { label: "Manager", value: manager ? <Link to={`/team/${manager.id}`}>{manager.name}</Link> : "—" },
              { label: "Joined", value: formatDate(employee.joiningDate) },
              { label: "Location", value: employee.location },
              { label: "Daily capacity", value: formatHours(employee.dailyCapacityHours) },
            ]}
          />
          {employee.skills.length > 0 && (
            <ul className="chips employee-overview__skills" aria-label="Skills">
              {employee.skills.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          )}
        </Panel>
        {reports.length > 0 && (
          <Panel title="Direct reports" subtitle={`${reports.length} people`}>
            <ul className="employee-overview__reports">
              {reports.map((r) => (
                <li key={r.id}>
                  <Link to={`/team/${r.id}`}>
                    <PersonLabel id={r.id} name={r.name} subtitle={r.title} />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}
