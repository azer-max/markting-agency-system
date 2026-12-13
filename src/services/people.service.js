import { PERMISSIONS as P } from "@/config/permissions";
import { LEAVE_TYPES, WORK_MODES } from "@/config/statuses";
import { SYSTEM_CONFIG } from "@/config/system";
import { DomainError, ForbiddenError, ValidationError } from "@/lib/errors";
import { atClock, MINUTE, toDayKey } from "@/utils/date";
import { logActivity } from "./activity.service";
import { authorize, employeesWith, nameOf } from "./auth.service";
import { checkLeaveConflicts, hasLeaveConflicts } from "./engines";
import { notify } from "./notification.service";
import { repos } from "./repositories";

/* -------------------------------- Attendance -------------------------------- */

export function getTodayAttendance(employeeId) {
  const key = toDayKey(new Date());
  return repos.attendance.list().find((a) => a.employeeId === employeeId && a.date === key) ?? null;
}

export function checkIn(actorId, mode) {
  authorize(actorId, P.ATTENDANCE_SELF);
  if (!WORK_MODES[mode]) throw new ValidationError("Choose office or remote.");
  if (getTodayAttendance(actorId)?.checkIn) throw new DomainError("You're already checked in today.");
  const now = new Date();
  const start = atClock(now, SYSTEM_CONFIG.workingHours.start);
  const lateMinutes = Math.max(0, Math.round((now.getTime() - start.getTime()) / MINUTE));
  const late = lateMinutes > SYSTEM_CONFIG.attendance.lateAfterMinutes;
  const existing = getTodayAttendance(actorId);
  const record = {
    employeeId: actorId,
    date: toDayKey(now),
    checkIn: now.toISOString(),
    checkOut: null,
    status: late ? "LATE" : "PRESENT",
    mode,
    lateMinutes: late ? lateMinutes : 0,
    earlyLeaveMinutes: 0,
    overtimeMinutes: 0,
  };
  const saved = existing ? repos.attendance.update(existing.id, record) : repos.attendance.insert(record);
  logActivity({
    actorId,
    action: "attendance.check_in",
    entityType: "attendance",
    entityId: saved.id,
    summary: `${nameOf(actorId)} checked in (${mode.toLowerCase()})${late ? `, ${lateMinutes}m late` : ""}`,
  });
  return saved;
}

export function checkOut(actorId) {
  authorize(actorId, P.ATTENDANCE_SELF);
  const record = getTodayAttendance(actorId);
  if (!record?.checkIn) throw new DomainError("You haven't checked in today.");
  if (record.checkOut) throw new DomainError("You're already checked out.");
  const now = new Date();
  const end = atClock(now, SYSTEM_CONFIG.workingHours.end);
  const diff = Math.round((now.getTime() - end.getTime()) / MINUTE);
  const saved = repos.attendance.update(record.id, {
    checkOut: now.toISOString(),
    overtimeMinutes: diff > 0 ? diff : 0,
    earlyLeaveMinutes: diff < 0 ? -diff : 0,
  });
  logActivity({
    actorId,
    action: "attendance.check_out",
    entityType: "attendance",
    entityId: saved.id,
    summary: `${nameOf(actorId)} checked out${diff < 0 ? ` ${-diff}m early` : diff > 0 ? ` with ${diff}m overtime` : ""}`,
  });
  return saved;
}

/* ----------------------------------- Leave ---------------------------------- */

export const leaveConflictsFor = (employeeId, startDate, endDate) =>
  checkLeaveConflicts(employeeId, startDate, endDate, { tasks: repos.tasks.list(), meetings: repos.meetings.list() });

export function requestLeave(actorId, input) {
  authorize(actorId, P.LEAVE_REQUEST);
  if (!input.startDate || !input.endDate) throw new ValidationError("Start and end dates are required.");
  if (input.endDate < input.startDate) throw new ValidationError("End date must be on or after the start date.");
  if (!LEAVE_TYPES[input.type]) throw new ValidationError("Choose a leave type.");
  const overlapping = repos.leaveRequests
    .list()
    .some((l) => l.employeeId === actorId && ["PENDING", "APPROVED"].includes(l.status) && l.startDate <= input.endDate && l.endDate >= input.startDate);
  if (overlapping) throw new ValidationError("You already have a pending or approved leave request for these dates.");
  const detail = leaveConflictsFor(actorId, input.startDate, input.endDate);
  const { items: _items, ...conflicts } = detail;
  const request = repos.leaveRequests.insert({
    employeeId: actorId,
    type: input.type,
    startDate: input.startDate,
    endDate: input.endDate,
    reason: input.reason,
    status: "PENDING",
    reviewedById: null,
    reviewedAt: null,
    reviewNote: "",
    conflicts,
  });
  const employee = repos.employees.get(actorId);
  logActivity({
    actorId,
    action: "leave.requested",
    entityType: "leave",
    entityId: request.id,
    summary: `${nameOf(actorId)} requested ${LEAVE_TYPES[input.type].label.toLowerCase()} (${input.startDate} → ${input.endDate})`,
  });
  notify({
    recipientIds: [...employeesWith(P.LEAVE_APPROVE).map((e) => e.id), employee?.managerId],
    excludeId: actorId,
    type: "LEAVE_REQUESTED",
    title: `Leave request: ${nameOf(actorId)}`,
    body: hasLeaveConflicts(conflicts)
      ? `Conflicts: ${conflicts.activeTasks} active tasks, ${conflicts.deadlines} deadlines, ${conflicts.emergencyTasks} emergency.`
      : `${input.startDate} → ${input.endDate}. No delivery conflicts detected.`,
    link: "/leave",
  });
  return request;
}

export function reviewLeave(actorId, requestId, decision, note = "") {
  authorize(actorId, P.LEAVE_APPROVE);
  const request = repos.leaveRequests.get(requestId);
  if (!request) throw new DomainError("Leave request not found.");
  if (request.status !== "PENDING") throw new DomainError("This request was already reviewed.");
  if (!["APPROVED", "REJECTED"].includes(decision)) throw new ValidationError("Unknown decision.");
  if (request.employeeId === actorId) throw new ForbiddenError("You can't review your own leave request.");
  repos.leaveRequests.update(requestId, { status: decision, reviewedById: actorId, reviewedAt: new Date().toISOString(), reviewNote: note });
  syncLeaveStatuses();
  logActivity({
    actorId,
    action: decision === "APPROVED" ? "leave.approved" : "leave.rejected",
    entityType: "leave",
    entityId: requestId,
    summary: `${nameOf(actorId)} ${decision === "APPROVED" ? "approved" : "rejected"} ${nameOf(request.employeeId)}'s leave`,
  });
  notify({
    recipientIds: [request.employeeId],
    type: decision === "APPROVED" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
    title: `Leave ${decision === "APPROVED" ? "approved" : "rejected"}`,
    body: `${request.startDate} → ${request.endDate}${note ? ` — ${note}` : ""}`,
    link: "/leave",
  });
}

/** Employee.status mirrors approved leave covering today (assignment picker reads this). */
export function syncLeaveStatuses(now = new Date()) {
  const key = toDayKey(now);
  const approved = repos.leaveRequests.list().filter((l) => l.status === "APPROVED");
  for (const employee of repos.employees.list()) {
    const away = approved.some((l) => l.employeeId === employee.id && l.startDate <= key && l.endDate >= key);
    if (away && employee.status !== "ON_LEAVE") repos.employees.update(employee.id, { status: "ON_LEAVE" });
    if (!away && employee.status === "ON_LEAVE") repos.employees.update(employee.id, { status: "ACTIVE" });
  }
}

/* ---------------------------------- Payroll --------------------------------- */

function assertPeriodOpen(period) {
  const run = repos.payrollRuns.list().find((r) => r.period === period);
  if (run && run.status !== "DRAFT") throw new DomainError(`Payroll for ${period} is ${run.status.toLowerCase()} and can no longer be changed.`);
}

export function addPayrollAdjustment(actorId, input) {
  authorize(actorId, P.PAYROLL_MANAGE);
  if (!input.employeeId) throw new ValidationError("Choose an employee.");
  assertPeriodOpen(input.period);
  if (!(input.quantity > 0)) throw new ValidationError("Amount must be greater than zero.");
  const adj = repos.payrollAdjustments.insert({ ...input, approved: false });
  logActivity({
    actorId,
    action: "payroll.adjustment",
    entityType: "payroll",
    entityId: adj.id,
    summary: `${nameOf(actorId)} added a ${input.type.toLowerCase().replace("_", " ")} adjustment for ${nameOf(input.employeeId)}`,
  });
  return adj;
}

export function approvePayrollAdjustment(actorId, id) {
  authorize(actorId, P.PAYROLL_MANAGE);
  const existing = repos.payrollAdjustments.get(id);
  if (!existing) throw new DomainError("Adjustment not found.");
  assertPeriodOpen(existing.period);
  const adj = repos.payrollAdjustments.update(id, { approved: true });
  logActivity({
    actorId,
    action: "payroll.adjustment_approved",
    entityType: "payroll",
    entityId: id,
    summary: `${nameOf(actorId)} approved a payroll adjustment for ${nameOf(adj.employeeId)}`,
  });
}

export function approvePayrollRun(actorId, period) {
  authorize(actorId, P.PAYROLL_MANAGE);
  const run = repos.payrollRuns.list().find((r) => r.period === period);
  if (!run) throw new DomainError("Payroll run not found.");
  if (run.status !== "DRAFT") throw new DomainError("This payroll run was already approved.");
  const pending = repos.payrollAdjustments.list().filter((a) => a.period === period && !a.approved).length;
  if (pending) throw new DomainError(`Approve or remove ${pending} pending adjustment${pending === 1 ? "" : "s"} before approving payroll.`);
  repos.payrollRuns.update(run.id, { status: "APPROVED", approvedById: actorId, approvedAt: new Date().toISOString() });
  logActivity({ actorId, action: "payroll.approved", entityType: "payroll", entityId: run.id, summary: `${nameOf(actorId)} approved payroll for ${period}` });
}
