import { DAY, toDate } from "@/utils/date";
import { clamp } from "@/utils/format";
import { isTaskDone, isTaskOpen } from "./dependency.engine";

export function employeePerformance(employee, tasks, timeEntries, now) {
  const mine = tasks.filter((t) => t.assigneeId === employee.id && !t.deletedAt);
  const done = mine.filter(isTaskDone);
  const from = now.getTime() - 30 * DAY;
  const recent = done.filter((t) => t.completedAt && toDate(t.completedAt).getTime() >= from);
  const onTime = done.filter((t) => t.completedAt && toDate(t.completedAt) <= toDate(t.dueAt));
  const overdue = mine.filter((t) => isTaskOpen(t) && toDate(t.dueAt) < now);
  const withEstimates = done.filter((t) => t.estimatedHours > 0 && t.actualHours > 0);
  const accuracy = withEstimates.length
    ? withEstimates.reduce((acc, t) => acc + clamp(1 - Math.abs(t.actualHours - t.estimatedHours) / t.estimatedHours, 0, 1), 0) / withEstimates.length
    : 1;
  const avgRevisions = mine.length ? mine.reduce((acc, t) => acc + t.revisionCount, 0) / mine.length : 0;
  const onTimeRate = done.length ? onTime.length / done.length : 1;
  const hoursLast30 = timeEntries.filter((e) => e.employeeId === employee.id && toDate(e.startedAt).getTime() >= from).reduce((acc, e) => acc + e.hours, 0);

  const quality = 1 - clamp(avgRevisions / 3, 0, 1);
  const delivery = clamp(1 - overdue.length * 0.15, 0, 1);
  const score = Math.round((onTimeRate * 0.4 + quality * 0.25 + accuracy * 0.15 + delivery * 0.2) * 100);

  return {
    employeeId: employee.id,
    active: mine.filter(isTaskOpen).length,
    completed: done.length,
    completedLast30: recent.length,
    overdue: overdue.length,
    onTimeRate,
    avgRevisions,
    hoursLast30,
    estimateAccuracy: accuracy,
    score,
  };
}
