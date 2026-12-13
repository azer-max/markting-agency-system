import { describe, expect, it } from "vitest";
import { computeCapacity } from "./capacity.engine";
import { checkLeaveConflicts, checkMeetingConflicts } from "./conflict.engine";
import { getHandoffTime, projectDeadlines, recalculateDownstreamDeadlines } from "./deadline.engine";
import { indexTasks, isTaskLocked, wouldCreateCycle } from "./dependency.engine";
import { deriveInvoiceStatus, documentTotals } from "./finance.engine";
import { calculatePayroll } from "./payroll.engine";
import { computeProfitability } from "./profitability.engine";
import { crossedThresholds, evaluateSla } from "./sla.engine";

const base = { organizationId: "org", createdAt: "2026-10-01T08:00:00.000Z", updatedAt: "2026-10-01T08:00:00.000Z", deletedAt: null };

function task(overrides) {
  return {
    ...base,
    code: overrides.id,
    title: overrides.id,
    description: "",
    clientId: "c",
    projectId: "p",
    campaignId: null,
    type: "STATIC_DESIGN",
    priority: "NORMAL",
    status: "TODO",
    assigneeId: "e1",
    createdById: "e0",
    reviewerId: null,
    dueAt: "2026-10-06T15:00:00.000Z",
    plannedDueAt: overrides.dueAt ?? "2026-10-06T15:00:00.000Z",
    estimatedHours: 4,
    actualHours: 0,
    startedAt: null,
    completedAt: null,
    dependsOn: [],
    checklist: [],
    approvalStatus: "NOT_SUBMITTED",
    deliverableStage: "BRIEF",
    revisionCount: 0,
    slaHours: 6,
    isEmergency: false,
    pinned: false,
    platform: null,
    publishAt: null,
    requiredSize: "",
    references: [],
    content: {},
    slaLog: { thresholds: [], overdue: false, emergency: false },
    ...overrides,
  };
}

const employee = {
  ...base,
  id: "e1",
  name: "Ahmed",
  email: "",
  phone: "",
  role: "CREATIVE",
  title: "Designer",
  departmentId: "d",
  managerId: null,
  joiningDate: "2024-01-01",
  salary: 22000,
  skills: [],
  dailyCapacityHours: 8,
  status: "ACTIVE",
  workMode: "OFFICE",
  location: "Cairo",
};

describe("dynamic deadlines", () => {
  it("sets the dependent deadline to actual handoff + SLA (11:25 + 6h = 17:25)", () => {
    const copy = task({ id: "copy", type: "COPYWRITING", status: "COMPLETED", dueAt: "2026-10-06T10:00:00", completedAt: "2026-10-06T11:25:00" });
    const design = task({ id: "design", dependsOn: ["copy"], slaHours: 6, dueAt: "2026-10-06T16:00:00" });
    const handoff = getHandoffTime(design, indexTasks([copy, design]));
    expect(handoff?.getHours()).toBe(11);
    expect(handoff?.getMinutes()).toBe(25);

    const [update] = recalculateDownstreamDeadlines("copy", [copy, design], new Date("2026-10-06T11:25:00"));
    const next = new Date(update.nextDueAt);
    expect(update.reason).toBe("HANDOFF");
    expect(next.getHours()).toBe(17);
    expect(next.getMinutes()).toBe(25);
  });

  it("propagates upstream delay to downstream projections", () => {
    const now = new Date("2026-10-06T14:00:00");
    const a = task({ id: "a", status: "IN_PROGRESS", dueAt: "2026-10-06T12:00:00" }); // 2h overdue
    const b = task({ id: "b", dependsOn: ["a"], slaHours: 4, dueAt: "2026-10-06T16:00:00" });
    const c = task({ id: "c", dependsOn: ["b"], slaHours: 2, dueAt: "2026-10-06T18:00:00" });
    const projections = projectDeadlines([a, b, c], now);
    expect(projections.get("b").slipHours).toBeCloseTo(2);
    expect(projections.get("c").slipHours).toBeCloseTo(2);
  });

  it("locks tasks until dependencies complete and detects cycles", () => {
    const a = task({ id: "a", status: "IN_PROGRESS" });
    const b = task({ id: "b", dependsOn: ["a"] });
    expect(isTaskLocked(b, indexTasks([a, b]))).toBe(true);
    expect(isTaskLocked(b, indexTasks([{ ...a, status: "COMPLETED" }, b]))).toBe(false);
    expect(wouldCreateCycle("a", "b", [a, b])).toBe(true);
  });
});

describe("SLA engine", () => {
  const now = new Date("2026-10-06T12:00:00");
  const at = (h) => new Date(now.getTime() + h * 3_600_000).toISOString();

  it("classifies remaining time", () => {
    expect(evaluateSla(task({ id: "t", dueAt: at(6) }), now).state).toBe("ON_TRACK");
    expect(evaluateSla(task({ id: "t", dueAt: at(3) }), now).state).toBe("WARNING");
    expect(evaluateSla(task({ id: "t", dueAt: at(0.5) }), now).state).toBe("CRITICAL");
    expect(evaluateSla(task({ id: "t", dueAt: at(-1) }), now).state).toBe("OVERDUE");
    expect(evaluateSla(task({ id: "t", dueAt: at(-3) }), now).state).toBe("EMERGENCY");
    expect(evaluateSla(task({ id: "t", dueAt: at(10), isEmergency: true }), now).state).toBe("EMERGENCY");
  });

  it("reports crossed warning thresholds (4h, 2h, 1h)", () => {
    expect(crossedThresholds(5)).toEqual([]);
    expect(crossedThresholds(1.5)).toEqual([4, 2]);
    expect(crossedThresholds(0.2)).toEqual([4, 2, 1]);
  });
});

describe("capacity", () => {
  it("flags an employee booked beyond capacity as overloaded", () => {
    const now = new Date("2026-10-06T09:00:00"); // Tuesday
    const due = new Date("2026-10-06T17:00:00").toISOString();
    const tasks = [task({ id: "t1", estimatedHours: 6, dueAt: due, status: "IN_PROGRESS" }), task({ id: "t2", estimatedHours: 4, dueAt: due })];
    const snap = computeCapacity(employee, { tasks, meetings: [], leaveRequests: [], holidays: [] }, now);
    expect(snap.today.booked).toBeCloseTo(10);
    expect(snap.status).toBe("OVERLOADED");
    expect(snap.today.overloaded).toBeCloseTo(2);
  });

  it("subtracts meetings from available production time", () => {
    const now = new Date("2026-10-06T08:00:00");
    const meeting = {
      ...base,
      id: "m",
      title: "Call",
      type: "CLIENT_CALL",
      startAt: "2026-10-06T10:00:00",
      endAt: "2026-10-06T12:00:00",
      attendeeIds: ["e1"],
      organizerId: "e1",
      clientId: null,
      projectId: null,
      location: "",
      overrodeConflicts: false,
    };
    const snap = computeCapacity(employee, { tasks: [], meetings: [meeting], leaveRequests: [], holidays: [] }, now);
    expect(snap.today.meetingHours).toBe(2);
    expect(snap.today.available).toBe(6);
  });
});

describe("conflicts", () => {
  it("warns when a meeting is close to a deadline", () => {
    const t = task({ id: "t", dueAt: "2026-10-06T14:45:00", status: "IN_PROGRESS" });
    const conflicts = checkMeetingConflicts(
      { attendeeIds: ["e1"], startAt: "2026-10-06T14:00:00", endAt: "2026-10-06T14:30:00" },
      { tasks: [t], meetings: [], leaveRequests: [], holidays: [], employees: [employee] },
    );
    expect(conflicts.some((c) => c.kind === "DEADLINE" && c.message.includes("45m"))).toBe(true);
  });

  it("summarises leave conflicts", () => {
    const tasks = [
      task({ id: "a", dueAt: "2026-10-16T12:00:00", status: "TODO" }),
      task({ id: "b", dueAt: "2026-10-17T12:00:00", status: "IN_PROGRESS" }),
      task({ id: "c", dueAt: "2026-10-30T12:00:00", isEmergency: true, status: "IN_PROGRESS" }),
    ];
    const summary = checkLeaveConflicts("e1", "2026-10-15", "2026-10-18", { tasks, meetings: [] });
    expect(summary).toMatchObject({ activeTasks: 3, deadlines: 2, emergencyTasks: 1 });
  });
});

describe("payroll", () => {
  it("computes net = base + overtime − unpaid leave − deductions − penalties", () => {
    const adj = (type, quantity, approved = true) => ({ ...base, id: type, employeeId: "e1", period: "2026-10", type, quantity, note: "", approved });
    const line = calculatePayroll(employee, [adj("OVERTIME", 8), adj("UNPAID_LEAVE", 1), adj("DEDUCTION", 500), adj("PENALTY", 200), adj("PENALTY", 999, false)], "2026-10");
    // hourly = 22000 / 22 / 8 = 125; overtime = 8 × 125 × 1.5 = 1500; daily = 1000
    expect(line.overtimePay).toBe(1500);
    expect(line.unpaidLeaveDeduction).toBe(1000);
    expect(line.net).toBe(22000 + 1500 - 1000 - 500 - 200);
    expect(line.pendingAdjustments).toBe(1);
  });
});

describe("finance & profitability", () => {
  const items = [{ id: "1", service: "Design", quantity: 2, unitPrice: 1000, discountPct: 10, taxPct: 14 }];

  it("totals line items with discount and tax", () => {
    expect(documentTotals(items)).toEqual({ subtotal: 2000, discount: 200, tax: 252, total: 2052 });
  });

  it("derives invoice status from payments and due date", () => {
    const invoice = {
      ...base,
      id: "i",
      number: "1",
      clientId: "c",
      projectId: null,
      quoteId: null,
      items,
      issueDate: "2026-09-01",
      dueDate: "2026-10-01",
      status: "SENT",
      notes: "",
      remindersSent: 0,
    };
    const payment = (amount, status) => ({
      ...base,
      id: `p${amount}`,
      invoiceId: "i",
      amount,
      method: "CASH",
      reference: "",
      receiptName: "",
      receivedAt: "2026-09-20",
      status,
      verifiedById: null,
      reconciledById: null,
      note: "",
    });
    const now = new Date("2026-10-06");
    expect(deriveInvoiceStatus(invoice, [], now)).toBe("OVERDUE");
    expect(deriveInvoiceStatus(invoice, [payment(2052, "PENDING")], now)).toBe("OVERDUE");
    expect(deriveInvoiceStatus(invoice, [payment(2052, "RECONCILED")], now)).toBe("PAID");
    expect(deriveInvoiceStatus({ ...invoice, dueDate: "2026-11-01" }, [payment(1000, "RECONCILED")], now)).toBe("PARTIALLY_PAID");
  });

  it("computes gross profit and margin", () => {
    const r = computeProfitability(100000, 40000, 20000, 300);
    expect(r.grossProfit).toBe(40000);
    expect(r.marginPct).toBe(40);
  });
});
