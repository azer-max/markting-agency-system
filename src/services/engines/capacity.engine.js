import { SYSTEM_CONFIG } from "@/config/system";
import { addDays, hoursBetween, isWorkingDay, startOfDay, toDate, toDayKey, workingDaysUntil } from "@/utils/date";
import { isTaskOpen } from "./dependency.engine";

export function isOnLeave(employeeId, day, leaveRequests) {
  const key = toDayKey(day);
  return leaveRequests.some((l) => l.employeeId === employeeId && l.status === "APPROVED" && l.startDate <= key && l.endDate >= key);
}

export const isHoliday = (day, holidays) => holidays.some((h) => h.date === toDayKey(day));

export function statusForRatio(ratio) {
  const t = SYSTEM_CONFIG.capacityThresholds;
  if (ratio < t.available) return "AVAILABLE";
  if (ratio < t.normal) return "NORMAL";
  if (ratio <= t.busy) return "BUSY";
  return "OVERLOADED";
}

/** Remaining effort on a task (keeps a floor so stale estimates still book time). */
export const remainingEffort = (task) => Math.max(task.estimatedHours - task.actualHours, task.estimatedHours * 0.15, 0.25);

/** Meeting hours that consume production time (deep work is production, not a meeting). */
export function meetingHoursOn(employeeId, day, meetings) {
  const key = toDayKey(day);
  return meetings
    .filter((m) => m.type !== "DEEP_WORK" && m.attendeeIds.includes(employeeId) && toDayKey(m.startAt) === key && !m.deletedAt)
    .reduce((acc, m) => acc + hoursBetween(m.startAt, m.endAt), 0);
}

/**
 * Next N working days starting today. Open tasks spread their remaining effort
 * evenly across working days until their due date (overdue work lands today).
 */
export function computeCapacity(employee, inputs, now, horizonDays = 5) {
  const days = [];
  let cursor = startOfDay(now);
  while (days.length < horizonDays) {
    if (isWorkingDay(cursor)) days.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }

  const openTasks = inputs.tasks.filter((t) => t.assigneeId === employee.id && isTaskOpen(t) && t.status !== "BACKLOG");
  const taskHoursByDay = new Map();
  for (const task of openTasks) {
    const due = toDate(task.dueAt);
    const span = due <= now ? 1 : workingDaysUntil(now, due);
    const perDay = remainingEffort(task) / span;
    let assigned = 0;
    for (const day of days) {
      if (assigned >= span) break;
      if (day > due && due > now) break;
      taskHoursByDay.set(toDayKey(day), (taskHoursByDay.get(toDayKey(day)) ?? 0) + perDay);
      assigned++;
    }
  }

  const week = days.map((day) => {
    const unavailable = isOnLeave(employee.id, day, inputs.leaveRequests) || isHoliday(day, inputs.holidays);
    const capacity = unavailable ? 0 : employee.dailyCapacityHours;
    const meetingHours = unavailable ? 0 : meetingHoursOn(employee.id, day, inputs.meetings);
    const taskHours = taskHoursByDay.get(toDayKey(day)) ?? 0;
    const booked = meetingHours + taskHours;
    const ratio = capacity > 0 ? booked / capacity : 0;
    return {
      date: toDayKey(day),
      capacity,
      meetingHours,
      taskHours,
      booked,
      available: Math.max(capacity - booked, 0),
      overloaded: Math.max(booked - capacity, 0),
      status: unavailable ? "ON_LEAVE" : statusForRatio(ratio),
    };
  });

  const onLeave = employee.status === "ON_LEAVE" || isOnLeave(employee.id, now, inputs.leaveRequests);
  const today = week[0];
  const sum = (key) => week.reduce((acc, d) => acc + d[key], 0);

  return {
    employeeId: employee.id,
    status: onLeave ? "ON_LEAVE" : today.status,
    dailyCapacity: employee.dailyCapacityHours,
    today,
    week,
    weeklyCapacity: sum("capacity"),
    weeklyBooked: sum("booked"),
    weeklyAvailable: sum("available"),
    weeklyOverloaded: sum("overloaded"),
    utilization: today.capacity > 0 ? today.booked / today.capacity : 0,
    activeTasks: openTasks.length,
    onLeave,
  };
}

/** Ranks teammates who could absorb a task (same role first, then most free hours). */
export function suggestReassignment(task, employees, snapshots) {
  const current = employees.find((e) => e.id === task.assigneeId);
  return employees
    .filter((e) => e.id !== task.assigneeId && e.status !== "INACTIVE")
    .map((e) => {
      const snap = snapshots.get(e.id);
      return {
        employeeId: e.id,
        availableHours: snap ? snap.today.available : 0,
        status: snap?.status ?? "AVAILABLE",
        sameRole: current ? current.role === e.role : false,
      };
    })
    .filter((s) => s.status !== "ON_LEAVE" && s.status !== "OVERLOADED" && s.sameRole)
    .sort((a, b) => b.availableHours - a.availableHours)
    .slice(0, 3);
}
