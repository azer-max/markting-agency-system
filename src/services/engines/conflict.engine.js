import { SYSTEM_CONFIG } from "@/config/system";
import { endOfDay, formatDuration, formatTime, fromDayKey, MINUTE, rangesOverlap, startOfDay, toDate, toDayKey } from "@/utils/date";
import { isHoliday, isOnLeave } from "./capacity.engine";
import { isTaskOpen } from "./dependency.engine";

/** Checks a proposed meeting against tasks, deadlines, leave, meetings, emergencies and deep work. */
export function checkMeetingConflicts(draft, inputs) {
  const start = toDate(draft.startAt);
  const end = toDate(draft.endAt);
  const windowMs = SYSTEM_CONFIG.meetingConflictWindowMinutes * MINUTE;
  const conflicts = [];
  const nameOf = (id) => inputs.employees.find((e) => e.id === id)?.name ?? "Attendee";

  if (isHoliday(start, inputs.holidays)) {
    const holiday = inputs.holidays.find((h) => h.date === toDayKey(start));
    conflicts.push({ kind: "HOLIDAY", employeeId: "", severity: "danger", message: `This date is a public holiday (${holiday?.name}).`, refId: holiday?.id ?? null });
  }

  for (const employeeId of draft.attendeeIds) {
    const name = nameOf(employeeId);

    if (isOnLeave(employeeId, start, inputs.leaveRequests)) {
      conflicts.push({ kind: "LEAVE", employeeId, severity: "danger", message: `${name} is on approved leave on this day.`, refId: null });
      continue;
    }

    for (const meeting of inputs.meetings) {
      if (meeting.id === draft.excludeMeetingId || meeting.deletedAt || !meeting.attendeeIds.includes(employeeId)) continue;
      if (!rangesOverlap(start, end, toDate(meeting.startAt), toDate(meeting.endAt))) continue;
      const deep = meeting.type === "DEEP_WORK";
      conflicts.push({
        kind: deep ? "DEEP_WORK" : "MEETING",
        employeeId,
        severity: deep ? "warning" : "danger",
        message: deep
          ? `${name} has a deep-work block (${formatTime(meeting.startAt)}–${formatTime(meeting.endAt)}).`
          : `${name} is already in "${meeting.title}" (${formatTime(meeting.startAt)}–${formatTime(meeting.endAt)}).`,
        refId: meeting.id,
      });
    }

    for (const task of inputs.tasks) {
      if (task.assigneeId !== employeeId || !isTaskOpen(task)) continue;
      const due = toDate(task.dueAt);
      if (due.getTime() < start.getTime() - windowMs || due.getTime() > end.getTime() + windowMs) continue;
      const deltaMs = due.getTime() - start.getTime();
      const message =
        due >= start && due <= end
          ? `${name}: "${task.title}" is due during this meeting (${formatTime(due)}).`
          : deltaMs > 0
            ? `This meeting overlaps with a deadline in ${formatDuration(deltaMs)} — ${name}: "${task.title}".`
            : `${name}: "${task.title}" was due ${formatDuration(deltaMs)} before this meeting and is still open.`;
      conflicts.push({ kind: "DEADLINE", employeeId, severity: task.isEmergency ? "danger" : "warning", message, refId: task.id });
    }

    const emergencies = inputs.tasks.filter((t) => t.assigneeId === employeeId && isTaskOpen(t) && (t.isEmergency || t.priority === "EMERGENCY"));
    for (const task of emergencies) {
      conflicts.push({ kind: "EMERGENCY", employeeId, severity: "danger", message: `${name} is working on an emergency task: "${task.title}".`, refId: task.id });
    }
  }

  return dedupe(conflicts);
}

function dedupe(conflicts) {
  const seen = new Set();
  return conflicts.filter((c) => {
    const key = `${c.kind}:${c.employeeId}:${c.refId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Work affected by an employee being away between two day keys (inclusive). */
export function checkLeaveConflicts(employeeId, startDate, endDate, inputs) {
  const start = startOfDay(fromDayKey(startDate));
  const end = endOfDay(fromDayKey(endDate));
  const active = inputs.tasks.filter((t) => t.assigneeId === employeeId && isTaskOpen(t));
  const inRange = (t) => {
    const due = toDate(t.dueAt);
    return due >= start && due <= end;
  };
  const deadlines = active.filter(inRange);
  const emergencies = active.filter((t) => t.isEmergency || t.priority === "EMERGENCY");
  const meetings = inputs.meetings.filter((m) => !m.deletedAt && m.attendeeIds.includes(employeeId) && rangesOverlap(start, end, toDate(m.startAt), toDate(m.endAt)));
  return {
    activeTasks: active.length,
    deadlines: deadlines.length,
    emergencyTasks: emergencies.length,
    meetings: meetings.length,
    taskIds: active.map((t) => t.id),
    items: active
      .map((t) => ({ taskId: t.id, title: t.title, dueAt: t.dueAt, isEmergency: t.isEmergency || t.priority === "EMERGENCY", inRange: inRange(t) }))
      .sort((a, b) => Number(b.inRange) - Number(a.inRange) || a.dueAt.localeCompare(b.dueAt)),
  };
}

export const hasLeaveConflicts = (c) => c.deadlines > 0 || c.emergencyTasks > 0;
