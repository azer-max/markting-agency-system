import { PLATFORMS, TASK_TYPES } from "@/config/taskTypes";
import { TASK_STATUSES } from "@/config/statuses";
import { MEETING_TYPE_LABELS } from "@/types";
import { addHours, toDate } from "./date";

const MEETING_TONE = { CLIENT_CALL: "info", INTERNAL: "neutral", REVIEW: "violet", DEEP_WORK: "primary", STANDUP: "neutral" };

/** Task as a span ending at its deadline (used by Gantt timelines). */
export function taskSpanEvent(task, { group, subtitle, onSelect } = {}) {
  const end = toDate(task.dueAt);
  const start = task.startedAt ? toDate(task.startedAt) : addHours(end, -Math.max(task.slaHours, task.estimatedHours));
  return {
    id: `task-${task.id}`,
    title: task.title,
    start: (start < end ? start : addHours(end, -1)).toISOString(),
    end: end.toISOString(),
    tone: task.isEmergency ? "emergency" : TASK_STATUSES[task.status].tone,
    emphasis: task.isEmergency,
    subtitle: subtitle ?? TASK_TYPES[task.type].label,
    group,
    onSelect,
  };
}

/** Task as a point at its publish date (content calendar) or deadline. */
export function taskPointEvent(task, { group, clientName, onSelect } = {}) {
  const at = task.publishAt ?? task.dueAt;
  const platform = task.platform ? PLATFORMS[task.platform].short : null;
  return {
    id: `task-${task.id}`,
    title: task.title,
    start: at,
    end: addHours(at, 1).toISOString(),
    tone: task.isEmergency ? "emergency" : TASK_STATUSES[task.status].tone,
    emphasis: task.isEmergency,
    subtitle: [clientName, platform, TASK_TYPES[task.type].label].filter(Boolean).join(" · "),
    group,
    onSelect,
  };
}

export const meetingEvent = (meeting, { group, onSelect } = {}) => ({
  id: `meeting-${meeting.id}`,
  title: meeting.title,
  start: meeting.startAt,
  end: meeting.endAt,
  tone: MEETING_TONE[meeting.type],
  subtitle: MEETING_TYPE_LABELS[meeting.type],
  group,
  onSelect,
});

export const leaveEvent = (leave, { group, title } = {}) => ({
  id: `leave-${leave.id}`,
  title: title ?? "On leave",
  start: `${leave.startDate}T00:00:00`,
  end: `${leave.endDate}T23:59:00`,
  tone: "warning",
  allDay: true,
  subtitle: "Leave",
  group,
});

export const holidayEvent = (holiday, { group } = {}) => ({
  id: `holiday-${holiday.id}`,
  title: holiday.name,
  start: `${holiday.date}T00:00:00`,
  end: `${holiday.date}T23:59:00`,
  tone: "violet",
  allDay: true,
  subtitle: "Public holiday",
  group,
});
