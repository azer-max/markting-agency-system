import { activityRepository, createRepository } from "@/lib/db/repository";

/** Repository layer: the only place services touch persisted data. */
export const repos = {
  departments: createRepository("departments"),
  employees: createRepository("employees"),
  clients: createRepository("clients"),
  projects: createRepository("projects"),
  campaigns: createRepository("campaigns"),
  tasks: createRepository("tasks"),
  taskComments: createRepository("taskComments"),
  files: createRepository("files"),
  approvalEvents: createRepository("approvalEvents"),
  revisions: createRepository("revisions"),
  meetings: createRepository("meetings"),
  timeEntries: createRepository("timeEntries"),
  attendance: createRepository("attendance"),
  leaveRequests: createRepository("leaveRequests"),
  holidays: createRepository("holidays"),
  payrollAdjustments: createRepository("payrollAdjustments"),
  payrollRuns: createRepository("payrollRuns"),
  quotes: createRepository("quotes"),
  invoices: createRepository("invoices"),
  payments: createRepository("payments"),
  expenses: createRepository("expenses"),
  notifications: createRepository("notifications"),
  activity: activityRepository,
};
