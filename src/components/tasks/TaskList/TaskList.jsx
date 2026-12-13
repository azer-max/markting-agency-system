import { useMemo } from "react";
import { Lock, Pin } from "lucide-react";
import { TASK_STATUSES } from "@/config/statuses";
import { useCollection, useLookups } from "@/hooks/useData";
import { useTaskDrawer } from "@/hooks/useInsights";
import { indexTasks, isTaskLocked } from "@/services/engines";
import { cx } from "@/utils/classNames";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import { EmptyState } from "@/components/ui/States/States";
import "./TaskList.css";

/** Dense, clickable task rows for dashboards and queues. Opens the global task drawer. */
export function TaskList({ tasks, emptyTitle = "Nothing here", emptyDescription, limit, showAssignee = true, showStatus = true }) {
  const { open } = useTaskDrawer();
  const all = useCollection("tasks");
  const { employee, client } = useLookups();
  const index = useMemo(() => indexTasks(all), [all]);
  const visible = limit ? tasks.slice(0, limit) : tasks;

  if (!tasks.length) return <EmptyState compact title={emptyTitle} description={emptyDescription} />;

  return (
    <ul className="task-list">
      {visible.map((t) => {
        const locked = isTaskLocked(t, index);
        const assignee = t.assigneeId ? employee.get(t.assigneeId) : null;
        return (
          <li key={t.id}>
            <button type="button" className={cx("task-list__row", (t.isEmergency || t.priority === "EMERGENCY") && "is-emergency")} onClick={() => open(t.id)}>
              <span className="task-list__main">
                <span className="task-list__title">
                  {t.pinned && <Pin size={11} className="task-list__pin" aria-label="Pinned" />}
                  {locked && <Lock size={11} className="subtle" aria-label="Locked" />}
                  <span className="truncate">{t.title}</span>
                </span>
                <span className="task-list__meta truncate">
                  <span className="mono">{t.code}</span> · {client.get(t.clientId)?.companyName}
                </span>
              </span>
              <span className="task-list__side">
                {showStatus && <StatusBadge map={TASK_STATUSES} value={t.status} />}
                <PriorityBadge priority={t.priority} compact />
                <DeadlineIndicator task={t} locked={locked} showDate={false} />
                {showAssignee && assignee && <Avatar id={assignee.id} name={assignee.name} size="xs" />}
              </span>
            </button>
          </li>
        );
      })}
      {limit && tasks.length > limit && <li className="task-list__more subtle">+{tasks.length - limit} more</li>}
    </ul>
  );
}
