import { addHours, HOUR, toDate } from "@/utils/date";
import { getDownstream, indexTasks, isTaskDone } from "./dependency.engine";

/**
 * Dynamic deadline engine.
 * When a task depends on others, its deadline = actual handoff time + task SLA.
 * Example: copy completed 11:25, design SLA 6h → design due 17:25.
 */

/** Actual handoff: latest completion among dependencies, or null if any is still open. */
export function getHandoffTime(task, index) {
  if (task.dependsOn.length === 0) return null;
  let latest = 0;
  for (const id of task.dependsOn) {
    const dep = index.get(id);
    if (!dep || dep.status === "CANCELLED") continue;
    if (!isTaskDone(dep) || !dep.completedAt) return null;
    latest = Math.max(latest, toDate(dep.completedAt).getTime());
  }
  return latest ? new Date(latest) : null;
}

export const dueFromHandoff = (handoff, slaHours) => addHours(handoff, slaHours);

/**
 * Project deadlines for every task, propagating upstream delays.
 * Open tasks can't finish before `now`, so overdue upstream work pushes downstream dates.
 */
export function projectDeadlines(tasks, now) {
  const index = indexTasks(tasks);
  const memo = new Map();
  const visiting = new Set();

  const project = (task) => {
    const cached = memo.get(task.id);
    if (cached) return cached;
    if (visiting.has(task.id)) {
      const fallback = toDate(task.dueAt);
      return { taskId: task.id, projectedDue: fallback, projectedFinish: fallback, slipHours: 0 };
    }
    visiting.add(task.id);

    let projectedDue = toDate(task.dueAt);
    const deps = task.dependsOn.map((id) => index.get(id)).filter((d) => Boolean(d) && d.status !== "CANCELLED");
    if (deps.length && !isTaskDone(task)) {
      const handoff = Math.max(...deps.map((d) => project(d).projectedFinish.getTime()));
      projectedDue = dueFromHandoff(new Date(handoff), task.slaHours);
    }

    const projectedFinish = isTaskDone(task) ? toDate(task.completedAt ?? task.dueAt) : new Date(Math.max(projectedDue.getTime(), now.getTime()));

    const result = {
      taskId: task.id,
      projectedDue,
      projectedFinish,
      slipHours: (projectedDue.getTime() - toDate(task.plannedDueAt).getTime()) / HOUR,
    };
    visiting.delete(task.id);
    memo.set(task.id, result);
    return result;
  };

  tasks.forEach(project);
  return memo;
}

/**
 * After `completedTaskId` completes, compute new due dates downstream:
 * newly unlocked tasks get handoff + SLA; still-locked tasks shift with the projection.
 */
export function recalculateDownstreamDeadlines(completedTaskId, tasks, now) {
  const index = indexTasks(tasks);
  const downstream = getDownstream(completedTaskId, tasks).filter((t) => !isTaskDone(t) && t.status !== "CANCELLED");
  if (!downstream.length) return [];
  const projections = projectDeadlines(tasks, now);
  const updates = [];

  for (const task of downstream) {
    const handoff = getHandoffTime(task, index);
    const next = handoff ? dueFromHandoff(handoff, task.slaHours) : projections.get(task.id)?.projectedDue;
    if (!next) continue;
    if (Math.abs(next.getTime() - toDate(task.dueAt).getTime()) < 60_000) continue;
    updates.push({
      taskId: task.id,
      previousDueAt: task.dueAt,
      nextDueAt: next.toISOString(),
      reason: handoff ? "HANDOFF" : "UPSTREAM_SHIFT",
    });
  }
  return updates;
}
