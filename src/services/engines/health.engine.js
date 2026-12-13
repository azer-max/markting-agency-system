import { toDate } from "@/utils/date";
import { isTaskDone, isTaskOpen } from "./dependency.engine";
import { evaluateSla } from "./sla.engine";

/** Progress = completed estimated hours / total estimated hours. */
export function projectProgress(projectTasks) {
  const relevant = projectTasks.filter((t) => t.status !== "CANCELLED");
  const total = relevant.reduce((acc, t) => acc + t.estimatedHours, 0);
  if (!total) return 0;
  const done = relevant.filter(isTaskDone).reduce((acc, t) => acc + t.estimatedHours, 0);
  return Math.round((done / total) * 100);
}

/**
 * Expected progress: share of estimated work whose deadline has already passed.
 * Falls back to elapsed calendar time for projects without planned tasks.
 */
export function scheduleProgress(project, now, projectTasks = []) {
  const planned = projectTasks.filter((t) => t.status !== "CANCELLED");
  const total = planned.reduce((acc, t) => acc + t.estimatedHours, 0);
  if (total > 0) {
    const due = planned.filter((t) => toDate(t.dueAt) <= now).reduce((acc, t) => acc + t.estimatedHours, 0);
    return Math.round((due / total) * 100);
  }
  const start = toDate(project.startDate).getTime();
  const end = toDate(project.endDate).getTime();
  if (end <= start) return 100;
  return Math.round(Math.min(Math.max((now.getTime() - start) / (end - start), 0), 1) * 100);
}

export function assessProjectHealth(project, tasks, now) {
  const projectTasks = tasks.filter((t) => t.projectId === project.id && !t.deletedAt);
  const open = projectTasks.filter(isTaskOpen);
  const progress = projectProgress(projectTasks);
  const expectedProgress = scheduleProgress(project, now, projectTasks);
  const emergencies = open.filter((t) => evaluateSla(t, now).state === "EMERGENCY").length;
  const blocked = open.filter((t) => t.status === "BLOCKED").length;
  const overdue = open.filter((t) => toDate(t.dueAt) < now).length;
  const base = { progress, expectedProgress, overdue, blocked, emergencies };

  if (project.healthOverride) return { ...base, health: project.healthOverride, reasons: ["Set manually"] };
  if (project.status === "COMPLETED") return { ...base, health: "COMPLETED", reasons: [] };
  if (project.status === "CANCELLED") return { ...base, health: "CANCELLED", reasons: [] };

  const reasons = [];
  if (emergencies) reasons.push(`${emergencies} emergency task${emergencies > 1 ? "s" : ""}`);
  if (blocked) reasons.push(`${blocked} blocked task${blocked > 1 ? "s" : ""}`);
  if (overdue) reasons.push(`${overdue} overdue task${overdue > 1 ? "s" : ""}`);
  const behind = expectedProgress - progress;
  if (behind > 25 && project.status === "ACTIVE") reasons.push(`${behind}% behind schedule`);

  if (emergencies) return { ...base, health: "EMERGENCY", reasons };
  if (blocked) return { ...base, health: "BLOCKED", reasons };
  if (overdue || behind > 25) return { ...base, health: "AT_RISK", reasons };
  return { ...base, health: "ON_TRACK", reasons };
}
