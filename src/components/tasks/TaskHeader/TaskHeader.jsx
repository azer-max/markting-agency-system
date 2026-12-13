import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Lock, Pause, Play, Send, Siren, X } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { DELIVERABLE_STAGES, TASK_STATUSES, TASK_STATUS_ORDER } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useAction } from "@/hooks/useAction";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { canEditTask, canSetTaskStatus } from "@/lib/auth/taskAccess";
import { getBlockingDependencies, indexTasks, isTaskDone } from "@/services/engines";
import { changeStatus, setEmergency, startTimer, stopTimer, submitForReview } from "@/services/task.service";
import { PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Button, IconButton } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import "./TaskHeader.css";

export function TaskHeader({ task, onClose }) {
  const user = useRequiredUser();
  const { can } = usePermissions();
  const run = useAction();
  const tasks = useCollection("tasks");
  const timeEntries = useCollection("timeEntries");
  const { client, project, campaign } = useLookups();

  const blocking = useMemo(() => getBlockingDependencies(task, indexTasks(tasks)), [task, tasks]);
  const timerRunning = timeEntries.some((t) => t.employeeId === user.id && t.taskId === task.id && !t.endedAt);
  const isMine = task.assigneeId === user.id;
  const canEdit = canEditTask(user, task, can);
  const statusOptions = TASK_STATUS_ORDER.filter((s) => s === task.status || canSetTaskStatus(task, s, can));
  const done = isTaskDone(task);
  const canSubmit = canEdit && !done && ["TODO", "IN_PROGRESS", "REVISION", "BLOCKED", "WAITING"].includes(task.status) && !blocking.length;

  return (
    <header className="task-header">
      <div className="task-header__top">
        <nav className="task-header__crumbs" aria-label="Task context">
          <span className="mono">{task.code}</span>
          <span aria-hidden>/</span>
          <Link to={`/clients/${task.clientId}`}>{client.get(task.clientId)?.companyName}</Link>
          {task.projectId && (
            <>
              <span aria-hidden>/</span>
              <Link to={`/projects/${task.projectId}`}>{project.get(task.projectId)?.name}</Link>
            </>
          )}
          {task.campaignId && <span className="subtle"> · {campaign.get(task.campaignId)?.name}</span>}
        </nav>
        {onClose && <IconButton icon={X} label="Close task" size="sm" onClick={onClose} />}
      </div>

      <h2 className="task-header__title">{task.title}</h2>

      <div className="task-header__badges">
        <StatusBadge map={TASK_STATUSES} value={task.status} />
        <PriorityBadge priority={task.priority} />
        <StatusBadge map={DELIVERABLE_STAGES} value={task.deliverableStage} dot={false} />
        <span className="task-header__type">{TASK_TYPES[task.type].label}</span>
        {blocking.length > 0 && (
          <span className="task-header__locked">
            <Lock size={12} /> Waiting on {blocking.map((b) => b.title).join(", ")}
          </span>
        )}
      </div>

      {canEdit && (
        <div className="task-header__actions">
          <Select aria-label="Change status" className="task-header__status" value={task.status} onChange={(e) => run(() => changeStatus(user.id, task.id, e.target.value))}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUSES[s].label}
              </option>
            ))}
          </Select>
          {isMine &&
            !done &&
            (timerRunning ? (
              <Button size="sm" variant="secondary" icon={Pause} onClick={() => run(() => stopTimer(user.id), "Timer stopped")}>
                Stop timer
              </Button>
            ) : (
              <Button size="sm" variant="secondary" icon={Play} disabled={blocking.length > 0} onClick={() => run(() => startTimer(user.id, task.id), "Timer started")}>
                Start timer
              </Button>
            ))}
          {canSubmit && (
            <Button size="sm" variant="primary" icon={Send} onClick={() => run(() => submitForReview(user.id, task.id), "Submitted for review")}>
              Submit for review
            </Button>
          )}
          {!done && !blocking.length && canSetTaskStatus(task, "COMPLETED", can) && (
            <Button size="sm" variant="ghost" icon={CheckCircle2} onClick={() => run(() => changeStatus(user.id, task.id, "COMPLETED"), "Task completed")}>
              Complete
            </Button>
          )}
          {can(P.TASKS_EMERGENCY) && !done && (
            <Button
              size="sm"
              variant={task.isEmergency ? "secondary" : "danger"}
              icon={Siren}
              onClick={() => run(() => setEmergency(user.id, task.id, !task.isEmergency), task.isEmergency ? "Emergency cleared" : "Escalated to emergency")}
            >
              {task.isEmergency ? "Clear emergency" : "Escalate"}
            </Button>
          )}
        </div>
      )}
    </header>
  );
}
