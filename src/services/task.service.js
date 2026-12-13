import { PERMISSIONS as P } from "@/config/permissions";
import { PRIORITIES, TASK_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { canSetTaskStatus } from "@/lib/auth/taskAccess";
import { DomainError, ForbiddenError, ValidationError } from "@/lib/errors";
import { eventBus } from "@/lib/realtime/eventBus";
import { formatDateTime, toDate } from "@/utils/date";
import { createId } from "@/utils/id";
import { logActivity } from "./activity.service";
import { authorize, can, nameOf } from "./auth.service";
import {
  dueFromHandoff,
  getBlockingDependencies,
  getDirectDependents,
  getHandoffTime,
  indexTasks,
  isOnLeave,
  isTaskDone,
  recalculateDownstreamDeadlines,
  wouldCreateCycle,
} from "./engines";
import { notify } from "./notification.service";
import { repos } from "./repositories";

const LOCK_SENSITIVE = ["IN_PROGRESS", "IN_REVIEW", "APPROVED", "COMPLETED"];

function getTask(id) {
  const task = repos.tasks.get(id);
  if (!task) throw new DomainError("Task not found.");
  return task;
}

function accountManagerFor(task) {
  return repos.clients.get(task.clientId)?.accountManagerId ?? null;
}

function projectManagerFor(task) {
  return task.projectId ? (repos.projects.get(task.projectId)?.projectManagerId ?? null) : null;
}

/** Assignees may update their own work; everyone else needs tasks.manage. */
function assertCanEdit(actorId, task) {
  if (task.assigneeId === actorId || task.reviewerId === actorId) return;
  if (can(actorId, P.TASKS_MANAGE) || can(actorId, P.APPROVALS_REVIEW)) return;
  throw new ForbiddenError("Only the assignee, reviewer or a manager can update this task.");
}

function publishUpdate(taskId, actorId) {
  eventBus.publish("task.updated", { taskId, actorId });
}

export function createTask(actorId, input) {
  authorize(actorId, P.TASKS_CREATE);
  if (!input.title?.trim()) throw new ValidationError("Title is required.");
  if (!repos.clients.get(input.clientId)) throw new ValidationError("Choose a client.");
  if (!TASK_TYPES[input.type]) throw new ValidationError("Choose a valid task type.");
  if (!PRIORITIES[input.priority]) throw new ValidationError("Choose a valid priority.");
  const project = input.projectId ? repos.projects.get(input.projectId) : null;
  if (input.projectId && project?.clientId !== input.clientId) throw new ValidationError("The project doesn't belong to this client.");
  if (input.campaignId && repos.campaigns.get(input.campaignId)?.clientId !== input.clientId) throw new ValidationError("The campaign doesn't belong to this client.");
  if ((input.dependsOn ?? []).some((id) => !repos.tasks.get(id))) throw new ValidationError("A dependency no longer exists.");
  if (!input.dueAt && !(input.dependsOn ?? []).length) throw new ValidationError("A due date is required.");
  if (input.assigneeId) assertAssignable(input.assigneeId);

  const all = repos.tasks.list();
  const prefix = project?.code ?? "GEN";
  const count = all.filter((t) => t.code.startsWith(`${prefix}-`)).length;
  const def = TASK_TYPES[input.type];

  let dueAt = input.dueAt;
  const draft = { dependsOn: input.dependsOn ?? [], slaHours: def.slaHours };
  const handoff = draft.dependsOn.length ? getHandoffTime(draft, indexTasks(all)) : null;
  if (handoff) dueAt = dueFromHandoff(handoff, def.slaHours).toISOString();

  const task = repos.tasks.insert({
    code: `${prefix}-${101 + count}`,
    title: input.title.trim(),
    description: input.description ?? "",
    clientId: input.clientId,
    projectId: input.projectId ?? null,
    campaignId: input.campaignId ?? null,
    type: input.type,
    priority: input.priority,
    status: "TODO",
    assigneeId: input.assigneeId,
    createdById: actorId,
    reviewerId: input.reviewerId ?? repos.clients.get(input.clientId)?.accountManagerId ?? null,
    dueAt,
    plannedDueAt: dueAt,
    estimatedHours: input.estimatedHours ?? def.defaultEstimateHours,
    actualHours: 0,
    startedAt: null,
    completedAt: null,
    dependsOn: input.dependsOn ?? [],
    checklist: [],
    approvalStatus: "NOT_SUBMITTED",
    deliverableStage: "BRIEF",
    revisionCount: 0,
    slaHours: def.slaHours,
    isEmergency: input.priority === "EMERGENCY",
    pinned: input.priority === "EMERGENCY",
    platform: input.platform ?? null,
    publishAt: input.publishAt ?? null,
    requiredSize: "",
    references: [],
    content: {},
    slaLog: { thresholds: [], overdue: false, emergency: input.priority === "EMERGENCY" },
  });

  logActivity({ actorId, action: "task.created", entityType: "task", entityId: task.id, clientId: task.clientId, summary: `${nameOf(actorId)} created "${task.title}"` });
  if (task.assigneeId) {
    logActivity({
      actorId,
      action: "task.assigned",
      entityType: "task",
      entityId: task.id,
      clientId: task.clientId,
      summary: `${nameOf(actorId)} assigned "${task.title}" to ${nameOf(task.assigneeId)}`,
    });
    notify({
      recipientIds: [task.assigneeId],
      excludeId: actorId,
      type: "TASK_ASSIGNED",
      title: `New task: ${task.title}`,
      body: `${nameOf(actorId)} assigned you a task due ${formatDateTime(task.dueAt)}.`,
      link: `/tasks?task=${task.id}`,
    });
  }
  publishUpdate(task.id, actorId);
  return task;
}

function assertAssignable(employeeId) {
  const employee = repos.employees.get(employeeId);
  if (!employee) throw new ValidationError("Assignee not found.");
  if (employee.status === "ON_LEAVE" || isOnLeave(employeeId, new Date(), repos.leaveRequests.list())) {
    throw new ValidationError(`${employee.name} is on leave and can't receive new assignments.`);
  }
}

export function assignTask(actorId, taskId, assigneeId) {
  authorize(actorId, P.TASKS_ASSIGN);
  const task = getTask(taskId);
  if (assigneeId) assertAssignable(assigneeId);
  const updated = repos.tasks.update(taskId, { assigneeId });
  logActivity({
    actorId,
    action: "task.assigned",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: assigneeId ? `${nameOf(actorId)} assigned "${task.title}" to ${nameOf(assigneeId)}` : `${nameOf(actorId)} unassigned "${task.title}"`,
  });
  if (assigneeId)
    notify({
      recipientIds: [assigneeId],
      excludeId: actorId,
      type: "TASK_ASSIGNED",
      title: `New task: ${task.title}`,
      body: `${nameOf(actorId)} assigned you this task.`,
      link: `/tasks?task=${taskId}`,
    });
  publishUpdate(taskId, actorId);
  return updated;
}

export function updateTaskDetails(actorId, taskId, patch) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  const next = { ...patch };
  const updated = repos.tasks.update(taskId, next);
  if (patch.dueAt && patch.dueAt !== task.dueAt) {
    logActivity({
      actorId,
      action: "task.due_changed",
      entityType: "task",
      entityId: taskId,
      clientId: task.clientId,
      summary: `${nameOf(actorId)} moved the deadline of "${task.title}" to ${formatDateTime(patch.dueAt)}`,
    });
  }
  publishUpdate(taskId, actorId);
  return updated;
}

export function setPriority(actorId, taskId, priority) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  if (!PRIORITIES[priority]) throw new ValidationError("Choose a valid priority.");
  if (priority === "EMERGENCY") return setEmergency(actorId, taskId, true);
  const updated = repos.tasks.update(taskId, { priority, ...(task.isEmergency ? { isEmergency: false, pinned: false } : {}) });
  logActivity({
    actorId,
    action: "task.priority",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} changed priority of "${task.title}" to ${PRIORITIES[priority].label}`,
  });
  publishUpdate(taskId, actorId);
  return updated;
}

/** Emergency escalation: pin, notify assignee/AM/PM, flag project risk. */
export function setEmergency(actorId, taskId, on) {
  if (actorId) authorize(actorId, P.TASKS_EMERGENCY);
  const task = getTask(taskId);
  const updated = repos.tasks.update(taskId, {
    isEmergency: on,
    pinned: on,
    priority: on ? "EMERGENCY" : task.priority === "EMERGENCY" ? "URGENT" : task.priority,
    slaLog: { ...task.slaLog, emergency: on },
  });
  logActivity({
    actorId,
    action: on ? "task.emergency" : "task.emergency_cleared",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: on ? `${nameOf(actorId)} escalated "${task.title}" to EMERGENCY` : `${nameOf(actorId)} cleared the emergency on "${task.title}"`,
  });
  if (on) {
    notify({
      recipientIds: [task.assigneeId, accountManagerFor(task), projectManagerFor(task)],
      excludeId: actorId,
      type: "EMERGENCY",
      title: `Emergency: ${task.title}`,
      body: `Due ${formatDateTime(task.dueAt)}. Pinned to the top of queues; workload is being recalculated.`,
      link: `/tasks?task=${taskId}`,
    });
    eventBus.publish("task.emergency", { taskId });
  }
  publishUpdate(taskId, actorId);
  return updated;
}

/** Central status transition with dependency locking and downstream recalculation. */
export function changeStatus(actorId, taskId, status, options = {}) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  if (!TASK_STATUSES[status]) throw new ValidationError("Unknown status.");
  if (task.status === status) return task;
  if (!canSetTaskStatus(task, status, (p) => can(actorId, p))) {
    const messages = {
      APPROVED: "Only a reviewer can approve work.",
      CANCELLED: "Only a manager can cancel a task.",
      COMPLETED: "This deliverable needs reviewer approval before it can be completed. Submit it for review.",
    };
    throw new ForbiddenError(messages[status]);
  }
  if (status === "IN_REVIEW" && !["PENDING_INTERNAL", "PENDING_CLIENT"].includes(task.approvalStatus)) {
    submitForReview(actorId, taskId);
    return getTask(taskId);
  }

  const all = repos.tasks.list();
  const blocking = getBlockingDependencies(task, indexTasks(all));
  if (blocking.length && LOCK_SENSITIVE.includes(status)) {
    throw new DomainError(`Locked: waiting on ${blocking.map((b) => `"${b.title}"`).join(", ")}.`, "LOCKED");
  }

  const now = new Date().toISOString();
  const becomingDone = (status === "COMPLETED" || status === "APPROVED") && !isTaskDone(task);
  const patch = { status };
  if (status === "IN_PROGRESS" && !task.startedAt) patch.startedAt = now;
  if (becomingDone) {
    patch.completedAt = now;
    patch.pinned = false;
    patch.isEmergency = false;
  }
  if (!["COMPLETED", "APPROVED"].includes(status) && isTaskDone(task)) patch.completedAt = null;
  if (status === "COMPLETED" && task.deliverableStage !== "DELIVERED") patch.deliverableStage = task.approvalStatus === "APPROVED" ? "DELIVERED" : task.deliverableStage;
  if (status === "IN_PROGRESS" && task.deliverableStage === "BRIEF") patch.deliverableStage = "PRODUCTION";

  const updated = repos.tasks.update(taskId, patch);
  if (!options.silent) {
    logActivity({
      actorId,
      action: `task.${status.toLowerCase()}`,
      entityType: "task",
      entityId: taskId,
      clientId: task.clientId,
      summary: `${nameOf(actorId)} moved "${task.title}" to ${TASK_STATUSES[status].label}`,
    });
  }
  if (becomingDone) {
    stopTimersForTask(taskId);
    handleCompletion(actorId, updated);
  }
  publishUpdate(taskId, actorId);
  return updated;
}

/** Unlock dependents and recalculate their deadlines from the actual handoff. */
function handleCompletion(actorId, completed) {
  const now = new Date();
  const all = repos.tasks.list();
  const updates = recalculateDownstreamDeadlines(completed.id, all, now);
  for (const update of updates) {
    const t = repos.tasks.get(update.taskId);
    if (!t) continue;
    repos.tasks.update(t.id, { dueAt: update.nextDueAt });
    const delta = (toDate(update.nextDueAt).getTime() - toDate(update.previousDueAt).getTime()) / 60_000;
    logActivity({
      actorId: null,
      action: "task.deadline_recalculated",
      entityType: "task",
      entityId: t.id,
      clientId: t.clientId,
      summary: `Deadline for "${t.title}" ${update.reason === "HANDOFF" ? "recalculated from actual handoff" : "shifted by upstream delay"}: ${formatDateTime(update.nextDueAt)} (${delta >= 0 ? "+" : ""}${Math.round(delta)}m)`,
      metadata: { previous: update.previousDueAt, next: update.nextDueAt },
    });
  }

  const index = indexTasks(repos.tasks.list());
  for (const dependent of getDirectDependents(completed.id, repos.tasks.list())) {
    if (getBlockingDependencies(dependent, index).length) continue;
    notify({
      recipientIds: [dependent.assigneeId],
      excludeId: actorId,
      type: "DEPENDENCY_COMPLETED",
      title: `Unlocked: ${dependent.title}`,
      body: `"${completed.title}" is done. Your deadline is ${formatDateTime(repos.tasks.get(dependent.id).dueAt)} (${dependent.slaHours}h SLA from handoff).`,
      link: `/tasks?task=${dependent.id}`,
    });
  }
}

export function submitForReview(actorId, taskId, note = "") {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  const all = repos.tasks.list();
  if (getBlockingDependencies(task, indexTasks(all)).length) throw new DomainError("Locked by incomplete dependencies.", "LOCKED");
  const latestFile = repos.files
    .list()
    .filter((f) => f.taskId === taskId && f.category === "DELIVERABLE")
    .flatMap((f) => f.versions)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0];
  repos.tasks.update(taskId, {
    status: "IN_REVIEW",
    approvalStatus: "PENDING_INTERNAL",
    deliverableStage: "INTERNAL_REVIEW",
    startedAt: task.startedAt ?? new Date().toISOString(),
  });
  repos.approvalEvents.insert({ taskId, action: "SUBMITTED", actorId, note, fileVersionId: latestFile?.id ?? null });
  stopTimersForTask(taskId);
  logActivity({
    actorId,
    action: "approval.submitted",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} submitted "${task.title}" for review${latestFile ? ` (${latestFile.label})` : ""}`,
  });
  notify({
    recipientIds: [task.reviewerId ?? accountManagerFor(task)],
    excludeId: actorId,
    type: "APPROVAL_REQUIRED",
    title: `Review required: ${task.title}`,
    body: `${nameOf(actorId)} submitted work for internal review.`,
    link: `/approvals?task=${taskId}`,
  });
  eventBus.publish("approval.updated", { taskId });
  publishUpdate(taskId, actorId);
}

export function toggleChecklistItem(actorId, taskId, itemId) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  repos.tasks.update(taskId, { checklist: task.checklist.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) });
  publishUpdate(taskId, actorId);
}

export function addChecklistItem(actorId, taskId, label) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  if (!label.trim()) return;
  repos.tasks.update(taskId, { checklist: [...task.checklist, { id: createId("chk"), label: label.trim(), done: false }] });
  publishUpdate(taskId, actorId);
}

export function addComment(actorId, taskId, body, internal = true) {
  const task = getTask(taskId);
  if (!body.trim()) throw new ValidationError("Comment can't be empty.");
  const comment = repos.taskComments.insert({ taskId, authorId: actorId, body: body.trim(), internal });
  logActivity({ actorId, action: "task.comment", entityType: "task", entityId: taskId, clientId: task.clientId, summary: `${nameOf(actorId)} commented on "${task.title}"` });
  notify({
    recipientIds: [task.assigneeId, task.reviewerId],
    excludeId: actorId,
    type: "TASK_UPDATED",
    title: `New comment on ${task.title}`,
    body: body.slice(0, 120),
    link: `/tasks?task=${taskId}`,
  });
  publishUpdate(taskId, actorId);
  return comment;
}

export function addDependency(actorId, taskId, dependencyId) {
  authorize(actorId, P.TASKS_MANAGE);
  const task = getTask(taskId);
  const dependency = getTask(dependencyId);
  if (task.dependsOn.includes(dependencyId)) return;
  if (wouldCreateCycle(taskId, dependencyId, repos.tasks.list())) throw new ValidationError("That dependency would create a circular chain.");
  repos.tasks.update(taskId, { dependsOn: [...task.dependsOn, dependencyId] });
  logActivity({
    actorId,
    action: "task.dependency_added",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} made "${task.title}" depend on "${dependency.title}"`,
  });
  publishUpdate(taskId, actorId);
}

export function removeDependency(actorId, taskId, dependencyId) {
  authorize(actorId, P.TASKS_MANAGE);
  const task = getTask(taskId);
  repos.tasks.update(taskId, { dependsOn: task.dependsOn.filter((id) => id !== dependencyId) });
  publishUpdate(taskId, actorId);
}

export function saveContentBlock(actorId, taskId, block, text) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  repos.tasks.update(taskId, { content: { ...task.content, [block]: text } });
}

/* ------------------------------- Time tracking ------------------------------ */

export function getActiveTimer(employeeId) {
  return repos.timeEntries.list().find((t) => t.employeeId === employeeId && !t.endedAt) ?? null;
}

export function startTimer(actorId, taskId) {
  const task = getTask(taskId);
  assertCanEdit(actorId, task);
  stopTimer(actorId);
  if (task.status === "TODO" || task.status === "BACKLOG" || task.status === "REVISION") {
    changeStatus(actorId, taskId, "IN_PROGRESS", { silent: task.status === "REVISION" });
  }
  repos.timeEntries.insert({ employeeId: actorId, taskId, projectId: task.projectId, startedAt: new Date().toISOString(), endedAt: null, hours: 0, note: "" });
  logActivity({
    actorId,
    action: "timer.started",
    entityType: "task",
    entityId: taskId,
    clientId: task.clientId,
    summary: `${nameOf(actorId)} started working on "${task.title}"`,
  });
  eventBus.publish("timer.changed", { employeeId: actorId });
}

export function stopTimer(actorId) {
  const active = getActiveTimer(actorId);
  if (!active) return null;
  const ended = new Date();
  const hours = Math.max((ended.getTime() - toDate(active.startedAt).getTime()) / 3_600_000, 0);
  repos.timeEntries.update(active.id, { endedAt: ended.toISOString(), hours: Math.round(hours * 100) / 100 });
  if (active.taskId) {
    const task = repos.tasks.get(active.taskId);
    if (task) repos.tasks.update(task.id, { actualHours: Math.round((task.actualHours + hours) * 100) / 100 });
  }
  eventBus.publish("timer.changed", { employeeId: actorId });
  return hours;
}

function stopTimersForTask(taskId) {
  repos.timeEntries
    .list()
    .filter((t) => t.taskId === taskId && !t.endedAt)
    .forEach((t) => stopTimer(t.employeeId));
}
