import { DONE_TASK_STATUSES, OPEN_TASK_STATUSES } from "@/config/statuses";

export const indexTasks = (tasks) => new Map(tasks.map((t) => [t.id, t]));

export const isTaskDone = (task) => DONE_TASK_STATUSES.includes(task.status);
export const isTaskOpen = (task) => OPEN_TASK_STATUSES.includes(task.status);

/** Dependencies that are not yet completed/approved. */
export function getBlockingDependencies(task, index) {
  return task.dependsOn.map((id) => index.get(id)).filter((dep) => Boolean(dep) && !isTaskDone(dep) && dep.status !== "CANCELLED");
}

/** A task is locked while any upstream dependency is incomplete. */
export const isTaskLocked = (task, index) => !isTaskDone(task) && getBlockingDependencies(task, index).length > 0;

/** Tasks that directly depend on `taskId`. */
export const getDirectDependents = (taskId, tasks) => tasks.filter((t) => t.dependsOn.includes(taskId));

/** Every task downstream of `taskId`, in breadth-first order. */
export function getDownstream(taskId, tasks) {
  const result = [];
  const seen = new Set([taskId]);
  const queue = [taskId];
  while (queue.length) {
    const current = queue.shift();
    for (const dependent of getDirectDependents(current, tasks)) {
      if (seen.has(dependent.id)) continue;
      seen.add(dependent.id);
      result.push(dependent);
      queue.push(dependent.id);
    }
  }
  return result;
}

export function getUpstream(task, index) {
  const result = [];
  const seen = new Set();
  const visit = (t) => {
    for (const id of t.dependsOn) {
      if (seen.has(id)) continue;
      seen.add(id);
      const dep = index.get(id);
      if (dep) {
        visit(dep);
        result.push(dep);
      }
    }
  };
  visit(task);
  return result;
}

/** The full ordered chain (ancestors → task → descendants) for display. */
export function getTaskChain(task, tasks) {
  const index = indexTasks(tasks);
  const chain = [...getUpstream(task, index), task, ...getDownstream(task.id, tasks)];
  const unique = Array.from(new Map(chain.map((t) => [t.id, t])).values());
  return topologicalSort(unique);
}

export function topologicalSort(tasks) {
  const ids = new Set(tasks.map((t) => t.id));
  const visited = new Set();
  const ordered = [];
  const index = indexTasks(tasks);
  const visit = (t) => {
    if (visited.has(t.id)) return;
    visited.add(t.id);
    t.dependsOn.filter((id) => ids.has(id)).forEach((id) => visit(index.get(id)));
    ordered.push(t);
  };
  tasks.forEach(visit);
  return ordered;
}

/** True if adding `dependencyId` as an upstream of `taskId` would create a cycle. */
export function wouldCreateCycle(taskId, dependencyId, tasks) {
  if (taskId === dependencyId) return true;
  return getDownstream(taskId, tasks).some((t) => t.id === dependencyId);
}
