import { PERMISSIONS as P } from "@/config/permissions";
import { DomainError, ForbiddenError, ValidationError } from "@/lib/errors";
import { eventBus } from "@/lib/realtime/eventBus";
import { formatDateTime } from "@/utils/date";
import { logActivity } from "./activity.service";
import { authorize, nameOf } from "./auth.service";
import { notify } from "./notification.service";
import { repos } from "./repositories";
import { getBlockingDependencies, indexTasks } from "./engines";
import { changeStatus } from "./task.service";

const AWAITING = ["PENDING_INTERNAL", "PENDING_CLIENT"];

function getTask(taskId) {
  const task = repos.tasks.get(taskId);
  if (!task) throw new DomainError("Task not found.");
  return task;
}

function assertApprovalState(task, allowed, message) {
  if (!allowed.includes(task.approvalStatus)) throw new DomainError(message);
}

function assertUnlocked(task) {
  if (getBlockingDependencies(task, indexTasks(repos.tasks.list())).length) throw new DomainError("Locked by incomplete dependencies.", "LOCKED");
}

function latestDeliverableVersionId(taskId) {
  return (
    repos.files
      .list()
      .filter((f) => f.taskId === taskId && f.category === "DELIVERABLE")
      .flatMap((f) => f.versions)
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0]?.id ?? null
  );
}

function finish(taskId, actorId) {
  eventBus.publish("approval.updated", { taskId });
  eventBus.publish("task.updated", { taskId, actorId });
}

/** Internal approval (or recording the client's approval when in client review). */
export function approve(actorId, taskId, note = "") {
  authorize(actorId, P.APPROVALS_REVIEW);
  const task = getTask(taskId);
  assertApprovalState(task, AWAITING, "Only work awaiting review can be approved.");
  const fromClient = task.approvalStatus === "PENDING_CLIENT";
  if (!fromClient && task.assigneeId === actorId) throw new ForbiddenError("You can't approve your own work.");
  assertUnlocked(task);
  repos.tasks.update(taskId, { approvalStatus: "APPROVED", deliverableStage: "APPROVED" });
  repos.approvalEvents.insert({ taskId, action: fromClient ? "CLIENT_APPROVED" : "APPROVED", actorId, note, fileVersionId: latestDeliverableVersionId(taskId) });
  repos.revisions
    .list()
    .filter((r) => r.taskId === taskId && !r.resolvedAt)
    .forEach((r) => repos.revisions.update(r.id, { resolvedAt: new Date().toISOString() }));
  changeStatus(actorId, taskId, "APPROVED", { silent: true });
  logActivity({
    actorId,
    action: fromClient ? "approval.client_approved" : "approval.approved",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: fromClient ? `${nameOf(actorId)} recorded client approval for "${task.title}"` : `${nameOf(actorId)} approved "${task.title}"`,
  });
  notify({
    recipientIds: [task.assigneeId],
    excludeId: actorId,
    type: fromClient ? "CLIENT_FEEDBACK" : "TASK_UPDATED",
    title: `${fromClient ? "Client approved" : "Approved"}: ${task.title}`,
    body: note || "Great work — the deliverable was approved.",
    link: `/tasks?task=${taskId}`,
  });
  finish(taskId, actorId);
}

export function requestRevision(actorId, taskId, request) {
  authorize(actorId, P.APPROVALS_REVIEW);
  if (!request.reason.trim() || !request.comment.trim()) throw new ValidationError("Reason and comment are required for a revision.");
  if (!request.deadline) throw new ValidationError("A revision deadline is required.");
  if (new Date(request.deadline).getTime() <= Date.now()) throw new ValidationError("The revision deadline must be in the future.");
  const task = getTask(taskId);
  assertApprovalState(task, [...AWAITING, "APPROVED"], "Revisions can only be requested on work that was submitted for review.");
  const number = task.revisionCount + 1;
  const source = request.source ?? (task.approvalStatus === "PENDING_CLIENT" ? "CLIENT" : "INTERNAL");

  repos.revisions.insert({
    taskId,
    number,
    reason: request.reason,
    comment: request.comment,
    priority: request.priority,
    deadline: request.deadline,
    requestedById: actorId,
    source,
    resolvedAt: null,
  });
  repos.approvalEvents.insert({
    taskId,
    action: source === "CLIENT" ? "CLIENT_CHANGES" : "REVISION_REQUESTED",
    actorId,
    note: `${request.reason}: ${request.comment}`,
    fileVersionId: latestDeliverableVersionId(taskId),
  });
  repos.tasks.update(taskId, {
    status: "REVISION",
    approvalStatus: "CHANGES_REQUESTED",
    deliverableStage: "REVISION",
    revisionCount: number,
    priority: request.priority,
    dueAt: request.deadline,
    completedAt: null,
    slaLog: { thresholds: [], overdue: false, emergency: task.slaLog.emergency },
  });
  logActivity({
    actorId,
    action: "approval.revision",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} requested revision #${number} on "${task.title}"`,
    metadata: { reason: request.reason },
  });
  notify({
    recipientIds: [task.assigneeId],
    excludeId: actorId,
    type: "REVISION_REQUESTED",
    title: `Revision #${number}: ${task.title}`,
    body: `${request.comment} — due ${formatDateTime(request.deadline)}.`,
    link: `/tasks?task=${taskId}`,
  });
  finish(taskId, actorId);
}

export function reject(actorId, taskId, note) {
  authorize(actorId, P.APPROVALS_REVIEW);
  if (!note?.trim()) throw new ValidationError("Please explain why the work is rejected.");
  const task = getTask(taskId);
  assertApprovalState(task, AWAITING, "Only work awaiting review can be rejected.");
  repos.tasks.update(taskId, { status: "TODO", approvalStatus: "REJECTED", deliverableStage: "PRODUCTION", completedAt: null });
  repos.approvalEvents.insert({ taskId, action: "REJECTED", actorId, note, fileVersionId: latestDeliverableVersionId(taskId) });
  logActivity({ actorId, action: "approval.rejected", entityType: "task", entityId: taskId, clientId: task.clientId, summary: `${nameOf(actorId)} rejected "${task.title}"` });
  notify({ recipientIds: [task.assigneeId], excludeId: actorId, type: "REVISION_REQUESTED", title: `Rejected: ${task.title}`, body: note, link: `/tasks?task=${taskId}` });
  finish(taskId, actorId);
}

export function sendToClient(actorId, taskId, note = "") {
  authorize(actorId, P.APPROVALS_SEND_TO_CLIENT);
  const task = getTask(taskId);
  assertApprovalState(task, ["PENDING_INTERNAL", "APPROVED"], "Only internally reviewed work can be sent to the client.");
  repos.tasks.update(taskId, { status: "IN_REVIEW", approvalStatus: "PENDING_CLIENT", deliverableStage: "CLIENT_REVIEW", completedAt: null });
  repos.approvalEvents.insert({ taskId, action: "SENT_TO_CLIENT", actorId, note, fileVersionId: latestDeliverableVersionId(taskId) });
  logActivity({
    actorId,
    action: "approval.sent_to_client",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} sent "${task.title}" to client`,
  });
  finish(taskId, actorId);
}

export function markDelivered(actorId, taskId) {
  authorize(actorId, P.APPROVALS_REVIEW);
  const task = getTask(taskId);
  assertApprovalState(task, ["APPROVED"], "Only approved work can be delivered.");
  if (task.deliverableStage === "DELIVERED") throw new DomainError("This deliverable was already delivered.");
  assertUnlocked(task);
  repos.tasks.update(taskId, { deliverableStage: "DELIVERED", approvalStatus: "APPROVED" });
  repos.approvalEvents.insert({ taskId, action: "DELIVERED", actorId, note: "", fileVersionId: latestDeliverableVersionId(taskId) });
  changeStatus(actorId, taskId, "COMPLETED", { silent: true });
  logActivity({
    actorId,
    action: "approval.delivered",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} delivered "${task.title}" to the client`,
  });
  finish(taskId, actorId);
}
