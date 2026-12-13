import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "@/config/permissions";
import { roleHasPermission } from "@/lib/auth/permissions";
import { store } from "@/lib/db/store";
import { addDays, toDayKey } from "@/utils/date";
import { approve, markDelivered, reject, requestRevision, sendToClient } from "./approval.service";
import { authorize } from "./auth.service";
import { createCampaign, createClient, createProject } from "./client.service";
import { uploadFile } from "./file.service";
import {
  cancelInvoice,
  convertQuoteToInvoice,
  createExpense,
  createInvoice,
  createQuote,
  reconcilePayment,
  recordPayment,
  rejectPayment,
  respondToQuote,
  reviewExpense,
  sendQuote,
  sendInvoice,
  verifyPayment,
} from "./finance.service";
import { markAllNotificationsRead } from "./notification.service";
import { addPayrollAdjustment, approvePayrollAdjustment, approvePayrollRun, checkIn, checkOut, requestLeave, reviewLeave } from "./people.service";
import { repos } from "./repositories";
import { cancelMeeting, scheduleMeeting } from "./schedule.service";
import { addComment, addDependency, assignTask, changeStatus, createTask, setEmergency, setPriority, startTimer, stopTimer, submitForReview } from "./task.service";
import { runFinanceSweep } from "./workers/finance.worker";
import { runSlaSweep } from "./workers/sla.worker";

const OWNER = "emp_azer";
const PM = "emp_nour";
const AM = "emp_laila"; // account manager (reviewer) for cli_nilebites
const COPY = "emp_salma";
const CREATIVE = "emp_ahmed";
const ON_LEAVE = "emp_yara";
const HR = "emp_dina";
const FINANCE = "emp_khaled";
const CLIENT = "cli_nilebites";
const PROJECT = "prj_nb_summer";
const OTHER_CLIENT_PROJECT = "prj_orbit_5g";

const HOUR = 3_600_000;
const inHours = (h) => new Date(Date.now() + h * HOUR).toISOString();
const day = (offset) => toDayKey(addDays(new Date(), offset));
const item = (over = {}) => ({ id: "li1", service: "Social content", quantity: 2, unitPrice: 1000, discountPct: 0, taxPct: 0, ...over });

const newTask = (over = {}) =>
  createTask(PM, { title: "Write captions", clientId: CLIENT, projectId: PROJECT, type: "COPYWRITING", priority: "NORMAL", assigneeId: COPY, dueAt: inHours(48), ...over });
const notificationsFor = (id, type) => repos.notifications.list().filter((n) => n.recipientId === id && (!type || n.type === type));
const lastLog = (action) => repos.activity.list().find((l) => l.action === action);

beforeEach(() => store.reset(new Date()));

describe("RBAC and tenancy", () => {
  it("resolves wildcard grants and rejects unknown users", () => {
    expect(roleHasPermission("OWNER", P.SALARY_VIEW)).toBe(true);
    expect(roleHasPermission("CREATIVE", P.SALARY_VIEW)).toBe(false);
    expect(roleHasPermission("PM", P.SALARY_VIEW)).toBe(false);
    expect(() => authorize("emp_ghost", P.DASHBOARD_VIEW)).toThrow(/Unknown user/);
    expect(() => authorize(CREATIVE, P.PAYROLL_MANAGE)).toThrow(/permission/);
  });

  it("never returns another organization's records", () => {
    const foreign = { ...repos.tasks.list()[0], id: "tsk_foreign", organizationId: "org_other" };
    store.setState((s) => ({ ...s, tasks: [...s.tasks, foreign] }));
    expect(repos.tasks.get("tsk_foreign")).toBeUndefined();
    expect(repos.tasks.list().some((t) => t.id === "tsk_foreign")).toBe(false);
    expect(() => repos.tasks.update("tsk_foreign", { title: "x" })).toThrow(/not found/);
  });

  it("keeps the activity log append-only and frozen", () => {
    const task = newTask();
    const log = repos.activity.list().find((l) => l.entityId === task.id);
    expect(Object.isFrozen(log)).toBe(true);
    expect(() => {
      "use strict";
      log.summary = "tampered";
    }).toThrow(TypeError);
    expect(repos.activity.update).toBeUndefined();
    expect(repos.activity.softDelete).toBeUndefined();
  });
});

describe("clients, projects and campaigns", () => {
  it("creates records with permission checks, validation and audit entries", () => {
    expect(() => createClient(COPY, { companyName: "X" })).toThrow(/permission/);
    expect(() => createClient(AM, { companyName: "  " })).toThrow(/Company name/);
    const client = createClient(AM, { companyName: "Nova Labs", contractType: "RETAINER", monthlyRetainer: 10000, paymentTermsDays: 30, accountManagerId: AM });
    expect(client.organizationId).toBeTruthy();
    expect(client.status).toBe("ONBOARDING");
    expect(lastLog("client.created").entityId).toBe(client.id);

    expect(() => createProject(AM, { name: "Launch", clientId: client.id })).toThrow(/permission/);
    const project = createProject(PM, { name: "Launch", clientId: client.id, projectManagerId: PM, accountManagerId: AM, startDate: day(0), endDate: day(30) });
    expect(project.code).toBe("NO-LAU");

    const campaign = createCampaign(AM, { name: "Q4 push", clientId: client.id, projectId: project.id, platforms: ["INSTAGRAM"] });
    expect(campaign.status).toBe("DRAFT");
  });
});

describe("task engine", () => {
  it("validates task creation", () => {
    expect(() => newTask({ title: " " })).toThrow(/Title/);
    expect(() => newTask({ clientId: "cli_missing" })).toThrow(/client/);
    expect(() => newTask({ type: "NOPE" })).toThrow(/task type/);
    expect(() => newTask({ projectId: OTHER_CLIENT_PROJECT })).toThrow(/doesn't belong/);
    expect(() => newTask({ dueAt: null })).toThrow(/due date/);
    expect(() => newTask({ dependsOn: ["tsk_missing"] })).toThrow(/dependency/);
    expect(() => newTask({ assigneeId: ON_LEAVE })).toThrow(/on leave/);
    expect(() => createTask(COPY, { title: "x", clientId: CLIENT, type: "COPYWRITING", priority: "NORMAL", dueAt: inHours(5) })).toThrow(/permission/);
  });

  it("creates, assigns and notifies, defaulting the reviewer to the client's account manager", () => {
    const task = newTask();
    expect(task.status).toBe("TODO");
    expect(task.reviewerId).toBe(AM);
    expect(task.slaHours).toBe(4);
    expect(task.code).toMatch(/^NB-/);
    expect(notificationsFor(COPY, "TASK_ASSIGNED").some((n) => n.link.includes(task.id))).toBe(true);

    expect(() => assignTask(COPY, task.id, CREATIVE)).toThrow(/permission/);
    expect(() => assignTask(PM, task.id, ON_LEAVE)).toThrow(/on leave/);
    assignTask(AM, task.id, "emp_youssef");
    expect(repos.tasks.get(task.id).assigneeId).toBe("emp_youssef");
  });

  it("restricts edits to the assignee, reviewer or managers", () => {
    const task = newTask();
    expect(() => changeStatus(CREATIVE, task.id, "IN_PROGRESS")).toThrow(/assignee, reviewer or a manager/);
    expect(() => addComment(CREATIVE, task.id, "  ")).toThrow(/empty/);
    expect(() => setPriority(COPY, task.id, "WHATEVER")).toThrow(/priority/);
    setPriority(COPY, task.id, "HIGH");
    expect(repos.tasks.get(task.id).priority).toBe("HIGH");
    expect(() => changeStatus(COPY, task.id, "NOT_A_STATUS")).toThrow(/Unknown status/);
  });

  it("locks dependents, rejects cycles and recalculates deadlines from the actual handoff", () => {
    const a = newTask({ title: "Copy", dueAt: inHours(72) });
    const b = newTask({ title: "Design", type: "STATIC_DESIGN", assigneeId: CREATIVE, dependsOn: [a.id], dueAt: inHours(96) });
    const plannedB = repos.tasks.get(b.id).dueAt;

    expect(() => changeStatus(CREATIVE, b.id, "IN_PROGRESS")).toThrow(/Locked/);
    expect(() => startTimer(CREATIVE, b.id)).toThrow(/Locked/);
    expect(() => submitForReview(CREATIVE, b.id)).toThrow(/Locked/);
    expect(() => addDependency(PM, a.id, b.id)).toThrow(/circular/);
    expect(() => addDependency(PM, a.id, a.id)).toThrow(/circular/);
    expect(() => addDependency(PM, a.id, "tsk_missing")).toThrow(/not found/);
    expect(repos.tasks.get(a.id).dependsOn).toEqual([]);

    submitForReview(COPY, a.id);
    approve(AM, a.id);
    const after = repos.tasks.get(b.id);
    expect(repos.tasks.get(a.id).status).toBe("APPROVED");
    expect(after.dueAt).not.toBe(plannedB);
    expect(after.plannedDueAt).toBe(plannedB);
    expect(new Date(after.dueAt).getTime()).toBeGreaterThan(Date.now());
    expect(lastLog("task.deadline_recalculated").entityId).toBe(b.id);
    expect(notificationsFor(CREATIVE, "DEPENDENCY_COMPLETED").length).toBeGreaterThan(0);
    changeStatus(CREATIVE, b.id, "IN_PROGRESS");
    expect(repos.tasks.get(b.id).startedAt).toBeTruthy();
  });

  it("requires reviewer approval before an assignee can complete or approve", () => {
    const task = newTask();
    expect(() => changeStatus(COPY, task.id, "APPROVED")).toThrow(/Only a reviewer/);
    expect(() => changeStatus(COPY, task.id, "COMPLETED")).toThrow(/needs reviewer approval/);
    expect(() => changeStatus(COPY, task.id, "CANCELLED")).toThrow(/Only a manager/);

    changeStatus(COPY, task.id, "IN_REVIEW");
    const submitted = repos.tasks.get(task.id);
    expect(submitted.approvalStatus).toBe("PENDING_INTERNAL");
    expect(repos.approvalEvents.list().some((e) => e.taskId === task.id && e.action === "SUBMITTED")).toBe(true);
    expect(notificationsFor(AM, "APPROVAL_REQUIRED").length).toBeGreaterThan(0);

    approve(AM, task.id);
    changeStatus(COPY, task.id, "COMPLETED");
    expect(repos.tasks.get(task.id).completedAt).toBeTruthy();

    const managed = newTask();
    changeStatus(PM, managed.id, "COMPLETED");
    expect(repos.tasks.get(managed.id).status).toBe("COMPLETED");
  });

  it("escalates emergencies, pins them and notifies the assignee, AM and PM", () => {
    const task = newTask();
    expect(() => setEmergency(COPY, task.id, true)).toThrow(/permission/);
    setEmergency(AM, task.id, true);
    const t = repos.tasks.get(task.id);
    expect(t).toMatchObject({ isEmergency: true, pinned: true, priority: "EMERGENCY" });
    for (const id of [COPY, PM]) expect(notificationsFor(id, "EMERGENCY").length).toBeGreaterThan(0);
    expect(notificationsFor(AM, "EMERGENCY").filter((n) => n.link.includes(task.id))).toHaveLength(0);
    expect(notificationsFor(COPY, "EMERGENCY")[0].channels).toContain("WHATSAPP");
    setEmergency(AM, task.id, false);
    expect(repos.tasks.get(task.id)).toMatchObject({ isEmergency: false, priority: "URGENT" });
  });

  it("tracks time with one running timer per person", () => {
    const a = newTask();
    const b = newTask({ title: "Second" });
    startTimer(COPY, a.id);
    expect(repos.tasks.get(a.id).status).toBe("IN_PROGRESS");
    startTimer(COPY, b.id);
    const running = repos.timeEntries.list().filter((e) => e.employeeId === COPY && !e.endedAt);
    expect(running).toHaveLength(1);
    expect(running[0].taskId).toBe(b.id);
    expect(stopTimer(COPY)).toBeGreaterThanOrEqual(0);
    expect(stopTimer(COPY)).toBeNull();
  });
});

describe("SLA worker", () => {
  it("warns once per threshold, flags overdue work and escalates long-overdue tasks", () => {
    const soon = newTask({ title: "Due soon", dueAt: inHours(3) });
    runSlaSweep(new Date());
    expect(notificationsFor(COPY, "TASK_DUE_SOON").filter((n) => n.link.includes(soon.id))).toHaveLength(1);
    expect(repos.tasks.get(soon.id).slaLog.thresholds).toContain(4);
    runSlaSweep(new Date());
    expect(notificationsFor(COPY, "TASK_DUE_SOON").filter((n) => n.link.includes(soon.id))).toHaveLength(1);

    const late = newTask({ title: "Late", dueAt: inHours(-3) });
    runSlaSweep(new Date());
    const t = repos.tasks.get(late.id);
    expect(t.slaLog.overdue).toBe(true);
    expect(t.isEmergency).toBe(true);
    expect(notificationsFor(COPY, "TASK_OVERDUE").some((n) => n.link.includes(late.id))).toBe(true);
    expect(notificationsFor(PM, "EMERGENCY").some((n) => n.link.includes(late.id))).toBe(true);
  });
});

describe("approvals and revisions", () => {
  const submitted = () => {
    const task = newTask();
    submitForReview(COPY, task.id, "v1 ready");
    return task;
  };

  it("guards approval actions by state and role", () => {
    const fresh = newTask();
    expect(() => approve(AM, fresh.id)).toThrow(/awaiting review/);
    expect(() => reject(AM, fresh.id, "no")).toThrow(/awaiting review/);
    expect(() => sendToClient(AM, fresh.id)).toThrow(/internally reviewed/);
    expect(() => markDelivered(AM, fresh.id)).toThrow(/approved work/);

    const task = submitted();
    expect(() => approve(COPY, task.id)).toThrow(/permission/);
    expect(() => reject(AM, task.id, " ")).toThrow(/explain/);
    expect(() => sendToClient(PM, task.id)).toThrow(/permission/);

    const own = newTask({ assigneeId: AM });
    submitForReview(AM, own.id);
    expect(() => approve(AM, own.id)).toThrow(/your own work/);
    approve(PM, own.id);
  });

  it("tracks revisions with reason, comment and a future deadline", () => {
    const task = submitted();
    expect(() => requestRevision(AM, task.id, { reason: "", comment: "x", priority: "HIGH", deadline: inHours(5) })).toThrow(/Reason and comment/);
    expect(() => requestRevision(AM, task.id, { reason: "Tone", comment: "x", priority: "HIGH" })).toThrow(/deadline is required/);
    expect(() => requestRevision(AM, task.id, { reason: "Tone", comment: "x", priority: "HIGH", deadline: inHours(-1) })).toThrow(/future/);

    requestRevision(AM, task.id, { reason: "Tone", comment: "Make it warmer", priority: "HIGH", deadline: inHours(6) });
    let t = repos.tasks.get(task.id);
    expect(t).toMatchObject({ status: "REVISION", approvalStatus: "CHANGES_REQUESTED", revisionCount: 1, priority: "HIGH" });
    expect(notificationsFor(COPY, "REVISION_REQUESTED").length).toBeGreaterThan(0);

    submitForReview(COPY, task.id);
    requestRevision(AM, task.id, { reason: "Length", comment: "Shorter", priority: "NORMAL", deadline: inHours(6) });
    expect(
      repos.revisions
        .list()
        .filter((r) => r.taskId === task.id)
        .map((r) => r.number),
    ).toEqual([1, 2]);

    submitForReview(COPY, task.id);
    approve(AM, task.id);
    t = repos.tasks.get(task.id);
    expect(t.approvalStatus).toBe("APPROVED");
    expect(
      repos.revisions
        .list()
        .filter((r) => r.taskId === task.id)
        .every((r) => r.resolvedAt),
    ).toBe(true);
  });

  it("runs internal review → client review → client approval → delivery", () => {
    const task = submitted();
    sendToClient(AM, task.id);
    expect(repos.tasks.get(task.id)).toMatchObject({ approvalStatus: "PENDING_CLIENT", deliverableStage: "CLIENT_REVIEW" });

    requestRevision(AM, task.id, { reason: "Client", comment: "Change CTA", priority: "HIGH", deadline: inHours(8) });
    expect(repos.revisions.list().find((r) => r.taskId === task.id).source).toBe("CLIENT");

    submitForReview(COPY, task.id);
    sendToClient(AM, task.id);
    approve(AM, task.id, "Approved by client");
    expect(repos.approvalEvents.list().some((e) => e.taskId === task.id && e.action === "CLIENT_APPROVED")).toBe(true);

    markDelivered(AM, task.id);
    expect(repos.tasks.get(task.id)).toMatchObject({ status: "COMPLETED", deliverableStage: "DELIVERED" });
    expect(() => markDelivered(AM, task.id)).toThrow(/already delivered/);
  });

  it("returns rejected work to production", () => {
    const task = submitted();
    reject(AM, task.id, "Off brief");
    expect(repos.tasks.get(task.id)).toMatchObject({ status: "TODO", approvalStatus: "REJECTED" });
  });
});

describe("files", () => {
  it("validates type, versions by name and enforces client/task access", () => {
    const task = newTask();
    const ctx = { clientId: CLIENT, projectId: PROJECT, taskId: task.id, category: "DELIVERABLE" };
    expect(() => uploadFile(COPY, { ...ctx, name: "virus.exe", sizeKb: 10 })).toThrow(/Unsupported/);
    const v1 = uploadFile(COPY, { ...ctx, name: "captions.docx", sizeKb: 10 });
    const v2 = uploadFile(COPY, { ...ctx, name: "captions-v2.docx", sizeKb: 12 });
    expect(v2.id).toBe(v1.id);
    expect(v2.versions.map((v) => v.label)).toEqual(["v1", "v2"]);

    expect(() => uploadFile(COPY, { ...ctx, clientId: "cli_orbit", name: "x.png", sizeKb: 1 })).toThrow(/different client/);
    expect(() => uploadFile(CREATIVE, { ...ctx, name: "x.png", sizeKb: 1 })).toThrow(/assignee or a task manager/);
    expect(() => uploadFile(COPY, { clientId: CLIENT, projectId: null, taskId: null, category: "DOCUMENT", name: "brief.pdf", sizeKb: 1 })).toThrow(/task manager/);
    expect(() => uploadFile(PM, { clientId: "cli_orbit", replaceFileId: v1.id, name: "captions.docx", sizeKb: 1 })).toThrow(/different client/);
    expect(uploadFile(PM, { clientId: CLIENT, projectId: null, taskId: null, category: "DOCUMENT", name: "brief.pdf", sizeKb: 1 }).versions).toHaveLength(1);
  });
});

describe("meetings", () => {
  it("detects conflicts, allows an explicit override and soft-deletes on cancel", () => {
    const start = new Date(addDays(new Date(), 2).setHours(11, 0, 0, 0));
    const input = { title: "Kickoff", type: "CLIENT_CALL", startAt: start.toISOString(), endAt: new Date(start.getTime() + HOUR).toISOString(), attendeeIds: [ON_LEAVE, COPY] };
    expect(() => scheduleMeeting(COPY, input)).toThrow(/permission/);
    expect(() => scheduleMeeting(PM, { ...input, endAt: input.startAt })).toThrow(/End time/);
    expect(() => scheduleMeeting(PM, { ...input, attendeeIds: [] })).toThrow(/attendee/);

    const blocked = scheduleMeeting(PM, input);
    expect(blocked.ok).toBe(false);
    expect(blocked.conflicts.some((c) => c.employeeId === ON_LEAVE)).toBe(true);

    const forced = scheduleMeeting(PM, input, { override: true });
    expect(forced.ok).toBe(true);
    expect(forced.meeting.overrodeConflicts).toBe(true);
    expect(notificationsFor(COPY, "MEETING").length).toBeGreaterThan(0);

    cancelMeeting(PM, forced.meeting.id);
    expect(repos.meetings.get(forced.meeting.id).deletedAt).toBeTruthy();
    expect(repos.meetings.list().some((m) => m.id === forced.meeting.id)).toBe(false);
  });
});

describe("attendance and leave", () => {
  it("checks in once, then out", () => {
    store.setState((s) => ({ ...s, attendance: s.attendance.filter((a) => a.employeeId !== COPY) }));
    expect(() => checkOut(COPY)).toThrow(/haven't checked in/);
    expect(() => checkIn(COPY, "BEACH")).toThrow(/office or remote/);
    const rec = checkIn(COPY, "REMOTE");
    expect(["PRESENT", "LATE"]).toContain(rec.status);
    expect(() => checkIn(COPY, "OFFICE")).toThrow(/already checked in/);
    checkOut(COPY);
    expect(() => checkOut(COPY)).toThrow(/already checked out/);
  });

  it("captures delivery conflicts, blocks overlaps and self-review", () => {
    newTask({ title: "Due during leave", dueAt: new Date(`${day(10)}T12:00:00`).toISOString() });
    expect(() => requestLeave(COPY, { type: "ANNUAL", startDate: day(12), endDate: day(10), reason: "" })).toThrow(/End date/);
    expect(() => requestLeave(COPY, { type: "HOLIDAY", startDate: day(10), endDate: day(11), reason: "" })).toThrow(/leave type/);

    const req = requestLeave(COPY, { type: "ANNUAL", startDate: day(9), endDate: day(11), reason: "Trip" });
    expect(req.status).toBe("PENDING");
    expect(req.conflicts.deadlines).toBeGreaterThanOrEqual(1);
    expect(notificationsFor(HR, "LEAVE_REQUESTED").length).toBeGreaterThan(0);
    expect(() => requestLeave(COPY, { type: "SICK", startDate: day(11), endDate: day(12), reason: "" })).toThrow(/already have/);

    expect(() => reviewLeave(COPY, req.id, "APPROVED")).toThrow(/permission/);
    expect(() => reviewLeave(HR, req.id, "MAYBE")).toThrow(/Unknown decision/);
    reviewLeave(HR, req.id, "APPROVED");
    expect(repos.leaveRequests.get(req.id)).toMatchObject({ status: "APPROVED", reviewedById: HR });
    expect(notificationsFor(COPY, "LEAVE_APPROVED").length).toBe(1);
    expect(() => reviewLeave(HR, req.id, "REJECTED")).toThrow(/already reviewed/);

    const own = requestLeave(HR, { type: "ANNUAL", startDate: day(20), endDate: day(21), reason: "" });
    expect(() => reviewLeave(HR, own.id, "APPROVED")).toThrow(/your own/);
    reviewLeave(OWNER, own.id, "REJECTED", "Busy week");
    expect(repos.leaveRequests.get(own.id).status).toBe("REJECTED");
  });

  it("marks people on approved leave today as unavailable for assignment", () => {
    const req = requestLeave(COPY, { type: "SICK", startDate: day(0), endDate: day(1), reason: "" });
    reviewLeave(HR, req.id, "APPROVED");
    expect(repos.employees.get(COPY).status).toBe("ON_LEAVE");
    expect(() => newTask()).toThrow(/on leave/);
  });
});

describe("payroll", () => {
  const period = () => repos.payrollRuns.list().find((r) => r.status === "DRAFT").period;

  it("is restricted, validated, and locks after approval", () => {
    const p = period();
    expect(() => addPayrollAdjustment(COPY, { employeeId: COPY, period: p, type: "BONUS", quantity: 100, note: "" })).toThrow(/permission/);
    expect(() => addPayrollAdjustment(PM, { employeeId: COPY, period: p, type: "BONUS", quantity: 100, note: "" })).toThrow(/permission/);
    expect(() => addPayrollAdjustment(HR, { employeeId: COPY, period: p, type: "BONUS", quantity: 0, note: "" })).toThrow(/greater than zero/);

    const adj = addPayrollAdjustment(HR, { employeeId: COPY, period: p, type: "BONUS", quantity: 500, note: "Great month" });
    expect(() => approvePayrollRun(HR, p)).toThrow(/pending adjustment/);
    repos.payrollAdjustments
      .list()
      .filter((a) => a.period === p && !a.approved)
      .forEach((a) => approvePayrollAdjustment(HR, a.id));
    expect(repos.payrollAdjustments.get(adj.id).approved).toBe(true);

    approvePayrollRun(HR, p);
    expect(repos.payrollRuns.list().find((r) => r.period === p).status).toBe("APPROVED");
    expect(() => approvePayrollRun(HR, p)).toThrow(/already approved/);
    expect(() => addPayrollAdjustment(HR, { employeeId: COPY, period: p, type: "BONUS", quantity: 1, note: "" })).toThrow(/can no longer be changed/);
    expect(() => approvePayrollAdjustment(HR, adj.id)).toThrow(/can no longer be changed/);
    expect(lastLog("payroll.approved")).toBeTruthy();
  });
});

describe("quotes, invoices and payments", () => {
  it("validates quote line items and permissions", () => {
    const base = { title: "Retainer", clientId: CLIENT, projectId: null, validUntil: day(14), notes: "" };
    expect(() => createQuote(COPY, { ...base, items: [item()] })).toThrow(/permission/);
    expect(() => createQuote(AM, { ...base, items: [] })).toThrow(/at least one/);
    expect(() => createQuote(AM, { ...base, items: [item({ quantity: 0 })] })).toThrow(/positive/);
    expect(() => createQuote(AM, { ...base, items: [item({ discountPct: 120 })] })).toThrow(/Discount/);
    expect(() => createQuote(AM, { ...base, items: [item({ service: " " })] })).toThrow(/service name/);
  });

  it("runs quote → client response via share link → invoice → payments → paid", () => {
    const quote = createQuote(AM, { title: "Retainer", clientId: CLIENT, projectId: PROJECT, validUntil: day(14), notes: "", items: [item()] });
    expect(quote.number).toMatch(/^QT-\d{4}-\d{4}$/);
    expect(() => respondToQuote(quote.shareToken, "APPROVED", "")).toThrow(/no longer awaiting/);
    sendQuote(AM, quote.id);
    expect(() => sendQuote(AM, quote.id)).toThrow(/Only draft/);

    expect(() => respondToQuote("bad-token", "APPROVED", "")).toThrow(/invalid/);
    expect(() => respondToQuote(quote.shareToken, "MAYBE", "x")).toThrow(/Unknown response/);
    expect(() => respondToQuote(quote.shareToken, "CHANGES_REQUESTED", " ")).toThrow(/short note/);
    respondToQuote(quote.shareToken, "CHANGES_REQUESTED", "Add one more reel");
    expect(repos.quotes.get(quote.id).clientResponse.note).toBe("Add one more reel");
    expect(lastLog("quote.client_changes_requested").actorId).toBeNull();
    expect(notificationsFor(AM, "CLIENT_FEEDBACK").length).toBeGreaterThan(0);

    sendQuote(AM, quote.id);
    respondToQuote(quote.shareToken, "APPROVED", "");
    expect(() => convertQuoteToInvoice(AM, quote.id)).toThrow(/permission/);
    const invoice = convertQuoteToInvoice(FINANCE, quote.id);
    expect(repos.quotes.get(quote.id)).toMatchObject({ status: "CONVERTED", invoiceId: invoice.id });
    expect(() => convertQuoteToInvoice(FINANCE, quote.id)).toThrow(/Only approved/);
    expect(invoice.status).toBe("DRAFT");
    expect(invoice.items[0].taxPct).toBe(0);

    const pay = (amount, reference) =>
      recordPayment(FINANCE, { invoiceId: invoice.id, amount, method: "BANK_TRANSFER", reference, receivedAt: new Date().toISOString(), receiptName: "", note: "" });
    expect(() => pay(100, "T0")).toThrow(/sent invoices/);
    sendInvoice(FINANCE, invoice.id);
    expect(() => sendInvoice(FINANCE, invoice.id)).toThrow(/Only draft/);
    expect(() => pay(0, "T0")).toThrow(/greater than zero/);
    expect(() => pay(100, " ")).toThrow(/reference/);
    expect(() => pay(2500, "T0")).toThrow(/outstanding balance/);
    expect(() => recordPayment(COPY, { invoiceId: invoice.id, amount: 1, method: "CASH", reference: "x" })).toThrow(/permission/);

    const first = pay(1500, "T1");
    expect(() => pay(600, "T2")).toThrow(/outstanding balance/);
    verifyPayment(FINANCE, first.id);
    expect(repos.invoices.get(invoice.id).status).toBe("PARTIALLY_PAID");
    expect(() => cancelInvoice(FINANCE, invoice.id)).toThrow(/recorded payments/);

    const second = pay(500, "T2");
    expect(() => rejectPayment(FINANCE, second.id, "")).toThrow(/reason/);
    reconcilePayment(FINANCE, second.id);
    expect(repos.invoices.get(invoice.id).status).toBe("PAID");
    expect(notificationsFor(AM, "INVOICE_PAID").length).toBe(1);
    expect(() => rejectPayment(FINANCE, second.id, "dup")).toThrow(/already reconciled/);
    expect(() => verifyPayment(FINANCE, second.id)).toThrow(/already reconciled/);
  });

  it("rejects responses to expired quotes and lets rejected payments free the balance", () => {
    const quote = createQuote(AM, { title: "Old", clientId: CLIENT, projectId: null, validUntil: day(-1), notes: "", items: [item()] });
    sendQuote(AM, quote.id);
    expect(() => respondToQuote(quote.shareToken, "APPROVED", "")).toThrow(/expired/);

    const invoice = createInvoice(FINANCE, { clientId: CLIENT, projectId: null, items: [item({ taxPct: 0 })] });
    sendInvoice(FINANCE, invoice.id);
    const p = recordPayment(FINANCE, { invoiceId: invoice.id, amount: 2000, method: "CASH", reference: "R1", receivedAt: new Date().toISOString() });
    rejectPayment(FINANCE, p.id, "Bounced");
    recordPayment(FINANCE, { invoiceId: invoice.id, amount: 2000, method: "CASH", reference: "R2", receivedAt: new Date().toISOString() });
    expect(repos.payments.list().filter((x) => x.invoiceId === invoice.id)).toHaveLength(2);

    const empty = createInvoice(FINANCE, { clientId: CLIENT, projectId: null, items: [item()] });
    cancelInvoice(FINANCE, empty.id);
    expect(repos.invoices.get(empty.id).status).toBe("CANCELLED");
  });

  it("marks overdue invoices and sends reminders once per step", () => {
    const invoice = createInvoice(FINANCE, { clientId: CLIENT, projectId: null, items: [item()], dueDate: addDays(new Date(), -3).toISOString() });
    sendInvoice(FINANCE, invoice.id);
    runFinanceSweep(new Date());
    expect(repos.invoices.get(invoice.id)).toMatchObject({ status: "OVERDUE", remindersSent: 1 });
    runFinanceSweep(new Date());
    expect(repos.invoices.get(invoice.id).remindersSent).toBe(1);
    runFinanceSweep(addDays(new Date(), 5));
    expect(repos.invoices.get(invoice.id).remindersSent).toBe(2);
  });
});

describe("expenses", () => {
  it("enforces separation of duties and single review", () => {
    const input = { category: "SOFTWARE", description: "Figma seats", vendor: "Figma", amount: 900, date: day(0), projectId: PROJECT, clientId: CLIENT };
    expect(() => createExpense(COPY, input)).toThrow(/permission/);
    expect(() => createExpense(FINANCE, { ...input, amount: 0 })).toThrow(/greater than zero/);
    expect(() => createExpense(FINANCE, { ...input, description: " " })).toThrow(/Description/);
    const exp = createExpense(FINANCE, input);
    expect(() => reviewExpense(FINANCE, exp.id, "APPROVED")).toThrow(/your own expense/);
    expect(() => reviewExpense(HR, exp.id, "MAYBE")).toThrow(/Unknown decision/);
    reviewExpense(HR, exp.id, "APPROVED");
    expect(repos.expenses.get(exp.id)).toMatchObject({ status: "APPROVED", reviewedById: HR });
    expect(() => reviewExpense(OWNER, exp.id, "REJECTED")).toThrow(/already reviewed/);
  });
});

describe("notifications", () => {
  it("marks only the recipient's notifications as read", () => {
    newTask();
    const before = notificationsFor(CREATIVE).filter((n) => !n.readAt).length;
    markAllNotificationsRead(COPY);
    expect(notificationsFor(COPY).every((n) => n.readAt)).toBe(true);
    expect(notificationsFor(CREATIVE).filter((n) => !n.readAt).length).toBe(before);
  });
});
