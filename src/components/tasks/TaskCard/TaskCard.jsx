import { Lock, MessageSquare, Paperclip, Pin, RotateCcw } from "lucide-react";
import { TASK_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useLookups } from "@/hooks/useData";
import { cx } from "@/utils/classNames";
import { DeadlineIndicator } from "@/components/indicators/DeadlineIndicator/DeadlineIndicator";
import { PriorityBadge, StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { Avatar } from "@/components/ui/Avatar/Avatar";
import "./TaskCard.css";

export function TaskCard({ task, locked, onOpen, showStatus = true, showClient = true, commentCount, fileCount, draggable, onDragStart }) {
  const { employee, client, campaign } = useLookups();
  const assignee = task.assigneeId ? employee.get(task.assigneeId) : null;
  const emergency = task.isEmergency || task.priority === "EMERGENCY";

  return (
    <button
      type="button"
      className={cx("task-card", emergency && "task-card--emergency", locked && "task-card--locked")}
      onClick={() => onOpen(task)}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/task-id", task.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart?.(task);
      }}
    >
      <div className="task-card__top">
        <span className="task-card__code mono">{task.code}</span>
        {task.pinned && <Pin size={12} className="task-card__pin" aria-label="Pinned" />}
        {locked && <Lock size={12} className="subtle" aria-label="Locked by dependency" />}
        <span className="task-card__spacer" />
        <PriorityBadge priority={task.priority} compact={task.priority !== "EMERGENCY"} />
      </div>
      <p className="task-card__title">{task.title}</p>
      {showClient && (
        <p className="task-card__context truncate">
          {client.get(task.clientId)?.companyName}
          {task.campaignId && ` · ${campaign.get(task.campaignId)?.name}`}
          <span className="subtle"> · {TASK_TYPES[task.type].label}</span>
        </p>
      )}
      <div className="task-card__meta">
        <DeadlineIndicator task={task} locked={locked} showDate={false} />
        {task.revisionCount > 0 && (
          <span className="task-card__chip" title="Revisions">
            <RotateCcw size={11} /> {task.revisionCount}
          </span>
        )}
        {!!commentCount && (
          <span className="task-card__chip">
            <MessageSquare size={11} /> {commentCount}
          </span>
        )}
        {!!fileCount && (
          <span className="task-card__chip">
            <Paperclip size={11} /> {fileCount}
          </span>
        )}
        <span className="task-card__spacer" />
        {showStatus && <StatusBadge map={TASK_STATUSES} value={task.status} />}
        {assignee && <Avatar id={assignee.id} name={assignee.name} size="xs" />}
      </div>
    </button>
  );
}
