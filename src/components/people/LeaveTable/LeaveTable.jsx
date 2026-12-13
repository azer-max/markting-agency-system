import { LEAVE_STATUSES, LEAVE_TYPES } from "@/config/statuses";
import { useLookups } from "@/hooks/useData";
import { hasLeaveConflicts } from "@/services/engines";
import { eachDay, formatShortDate, fromDayKey, isWorkingDay } from "@/utils/date";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { PersonLabel } from "@/components/ui/Avatar/Avatar";
import { Badge } from "@/components/ui/Badge/Badge";

export const leaveWorkingDays = (l) => eachDay(fromDayKey(l.startDate), fromDayKey(l.endDate)).filter(isWorkingDay).length;

export function LeaveConflictBadge({ conflicts }) {
  if (!conflicts) return null;
  return hasLeaveConflicts(conflicts) ? (
    <Badge tone={conflicts.emergencyTasks ? "danger" : "warning"}>
      {conflicts.activeTasks} tasks · {conflicts.deadlines} deadlines · {conflicts.meetings ?? 0} meetings
      {conflicts.emergencyTasks ? ` · ${conflicts.emergencyTasks} emergency` : ""}
    </Badge>
  ) : (
    <Badge tone="success">No conflicts</Badge>
  );
}

/** Leave requests with delivery-conflict summary. `actions(request)` renders row actions. */
export function LeaveTable({ requests, showEmployee = true, actions, emptyTitle = "No leave requests" }) {
  const { employee } = useLookups();
  return (
    <DataTable
      rows={requests}
      getRowId={(l) => l.id}
      emptyTitle={emptyTitle}
      caption="Leave requests"
      initialSort={{ key: "start", dir: "desc" }}
      columns={[
        ...(showEmployee
          ? [
              {
                key: "employee",
                header: "Employee",
                primary: true,
                sortValue: (l) => employee.get(l.employeeId)?.name ?? "",
                render: (l) => <PersonLabel id={l.employeeId} name={employee.get(l.employeeId)?.name ?? "Unknown"} subtitle={employee.get(l.employeeId)?.title} />,
              },
            ]
          : []),
        { key: "type", header: "Type", primary: !showEmployee, render: (l) => <StatusBadge map={LEAVE_TYPES} value={l.type} /> },
        {
          key: "start",
          header: "Dates",
          sortValue: (l) => l.startDate,
          render: (l) => (
            <span className="mono">
              {formatShortDate(l.startDate)} → {formatShortDate(l.endDate)}
            </span>
          ),
        },
        { key: "days", header: "Days", align: "right", sortValue: leaveWorkingDays, render: leaveWorkingDays },
        { key: "reason", header: "Reason", hideOnMobile: true, render: (l) => <span className="muted">{l.reason || "—"}</span> },
        { key: "conflicts", header: "Delivery impact", render: (l) => (l.status === "PENDING" ? <LeaveConflictBadge conflicts={l.conflicts} /> : <span className="subtle">—</span>) },
        { key: "status", header: "Status", sortValue: (l) => l.status, render: (l) => <StatusBadge map={LEAVE_STATUSES} value={l.status} /> },
        ...(actions ? [{ key: "actions", header: "", align: "right", render: actions }] : []),
      ]}
    />
  );
}
