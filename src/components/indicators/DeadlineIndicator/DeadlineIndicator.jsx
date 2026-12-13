import { Clock, Lock } from "lucide-react";
import { SLA_STATES } from "@/config/statuses";
import { useNow } from "@/hooks/useNow";
import { evaluateSla } from "@/services/engines";
import { formatDateTime, formatDuration, formatTime, isSameDay } from "@/utils/date";
import { cx } from "@/utils/classNames";
import "./DeadlineIndicator.css";

/** Due date with live countdown coloured by SLA state. */
export function DeadlineIndicator({ task, locked, showDate = true }) {
  const now = useNow();
  const sla = evaluateSla(task, now);
  const tone = SLA_STATES[sla.state].tone;
  const done = sla.state === "MET" || sla.state === "MISSED";
  const relative = done
    ? sla.state === "MET"
      ? "on time"
      : "late"
    : sla.remainingMs >= 0
      ? `in ${formatDuration(sla.remainingMs)}`
      : `${formatDuration(sla.remainingMs)} overdue`;
  const date = isSameDay(task.dueAt, now) ? `Today ${formatTime(task.dueAt)}` : formatDateTime(task.dueAt);

  return (
    <span
      className={cx("deadline", sla.state === "EMERGENCY" && "deadline--emergency")}
      data-tone={tone}
      title={`Due ${formatDateTime(task.dueAt)} · ${SLA_STATES[sla.state].label}`}
    >
      {locked ? <Lock size={12} aria-label="Locked" /> : <Clock size={12} aria-hidden />}
      {showDate && <span className="deadline__date">{date}</span>}
      <span className="deadline__relative">{relative}</span>
    </span>
  );
}
