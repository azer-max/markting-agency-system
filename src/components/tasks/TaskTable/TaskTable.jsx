import { useMemo } from "react";
import { Lock, Pin } from "lucide-react";
import { PRIORITY_WEIGHT, TASK_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { useNow } from "@/hooks/useNow";
import { evaluateSla, indexTasks, isTaskLocked } from "@/services/engines";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { SLAIndicator } from "@/components/indicators/SLAIndicator/SLAIndicator";
import { PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { DataTable } from "@/components/tables/DataTable/DataTable";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import "./TaskTable.css";

export function TaskTable({ tasks, onOpen, hide = [], emptyTitle = "No tasks match" }) {
  const allTasks = useCollection("tasks");
  const { employee, client } = useLookups();
  const now = useNow();
  const index = useMemo(() => indexTasks(allTasks), [allTasks]);

  const columns = [
    {
      key: "title",
      header: "Task",
      primary: true,
      sortValue: (t) => t.title,
      render: (t) => (
        <div className="task-table__title">
          <span className="mono subtle task-table__code">{t.code}</span>
          {t.pinned && <Pin size={12} className="task-table__pin" aria-label="Pinned" />}
          {isTaskLocked(t, index) && <Lock size={12} className="subtle" aria-label="Locked" />}
          <span className="truncate">{t.title}</span>
        </div>
      ),
    },
    ...(!hide.includes("client")
      ? [
          {
            key: "client",
            header: "Client",
            sortValue: (t) => client.get(t.clientId)?.companyName ?? "",
            render: (t) => <span className="truncate muted">{client.get(t.clientId)?.companyName}</span>,
          },
        ]
      : []),
    ...(!hide.includes("type") ? [{ key: "type", header: "Type", hideOnMobile: true, render: (t) => <span className="muted">{TASK_TYPES[t.type].label}</span> }] : []),
    { key: "status", header: "Status", sortValue: (t) => t.status, render: (t) => <StatusBadge map={TASK_STATUSES} value={t.status} /> },
    { key: "priority", header: "Priority", sortValue: (t) => PRIORITY_WEIGHT[t.priority], render: (t) => <PriorityBadge priority={t.priority} /> },
    ...(!hide.includes("assignee")
      ? [
          {
            key: "assignee",
            header: "Assignee",
            sortValue: (t) => (t.assigneeId ? (employee.get(t.assigneeId)?.name ?? "") : ""),
            render: (t) => {
              const a = t.assigneeId ? employee.get(t.assigneeId) : null;
              return a ? (
                <span className="task-table__person">
                  <Avatar id={a.id} name={a.name} size="xs" />
                  <span className="truncate">{a.name}</span>
                </span>
              ) : (
                <span className="subtle">Unassigned</span>
              );
            },
          },
        ]
      : []),
    { key: "due", header: "Deadline", sortValue: (t) => t.dueAt, render: (t) => <DeadlineIndicator task={t} locked={isTaskLocked(t, index)} /> },
    ...(!hide.includes("sla") ? [{ key: "sla", header: "SLA", width: "140px", hideOnMobile: true, render: (t) => <SLAIndicator task={t} /> }] : []),
  ];

  return (
    <DataTable
      rows={tasks}
      columns={columns}
      getRowId={(t) => t.id}
      onRowClick={onOpen}
      emptyTitle={emptyTitle}
      rowTone={(t) => {
        const state = evaluateSla(t, now).state;
        if (state === "EMERGENCY") return "emergency";
        if (state === "OVERDUE") return "danger";
        if (state === "CRITICAL") return "warning";
        return null;
      }}
      caption="Tasks"
    />
  );
}
