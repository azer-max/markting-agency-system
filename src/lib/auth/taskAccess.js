import { PERMISSIONS as P } from "@/config/permissions";

/** Mirrors the service-layer rule: assignee, reviewer, or a manager/reviewer role may edit a task. */
export const canEditTask = (user, task, can) =>
  Boolean(user && task) && (task.assigneeId === user.id || task.reviewerId === user.id || can(P.TASKS_MANAGE) || can(P.APPROVALS_REVIEW));

/** Assignee, or staff who can both upload and manage tasks, may add deliverable files. */
export const canUploadToTask = (user, task, can) => Boolean(user && task) && (task.assigneeId === user.id || (can(P.FILES_UPLOAD) && can(P.TASKS_MANAGE)));

/**
 * Approval gate: only reviewers/managers may mark work APPROVED or CANCELLED, and a task with a
 * reviewer can only be COMPLETED by its assignee once the reviewer has approved it.
 */
export const canSetTaskStatus = (task, status, can) => {
  if (status !== "APPROVED" && status !== "COMPLETED" && status !== "CANCELLED") return true;
  if (can(P.APPROVALS_REVIEW) || can(P.TASKS_MANAGE)) return true;
  return status === "COMPLETED" && (!task.reviewerId || task.approvalStatus === "APPROVED");
};
