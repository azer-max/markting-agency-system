/**
 * Display metadata for every enumerated status in the system.
 * `tone` maps to a semantic color token (see lib/theme.ts), never a raw color.
 */

function defineStatuses(map) {
  return map;
}

export const TASK_STATUSES = defineStatuses({
  BACKLOG: { label: "Backlog", tone: "neutral" },
  TODO: { label: "To do", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "primary" },
  WAITING: { label: "Waiting", tone: "orange" },
  BLOCKED: { label: "Blocked", tone: "danger" },
  IN_REVIEW: { label: "In review", tone: "violet" },
  REVISION: { label: "Revision", tone: "warning" },
  APPROVED: { label: "Approved", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const TASK_STATUS_ORDER = Object.keys(TASK_STATUSES);
export const OPEN_TASK_STATUSES = ["BACKLOG", "TODO", "IN_PROGRESS", "WAITING", "BLOCKED", "IN_REVIEW", "REVISION"];
export const DONE_TASK_STATUSES = ["APPROVED", "COMPLETED"];
export const BOARD_COLUMNS = ["TODO", "IN_PROGRESS", "WAITING", "BLOCKED", "IN_REVIEW", "REVISION", "COMPLETED"];

export const PRIORITIES = defineStatuses({
  LOW: { label: "Low", tone: "neutral" },
  NORMAL: { label: "Normal", tone: "info" },
  HIGH: { label: "High", tone: "warning" },
  URGENT: { label: "Urgent", tone: "orange" },
  EMERGENCY: { label: "Emergency", tone: "emergency" },
});

export const PRIORITY_ORDER = Object.keys(PRIORITIES);
export const PRIORITY_WEIGHT = { LOW: 0, NORMAL: 1, HIGH: 2, URGENT: 3, EMERGENCY: 4 };

export const PROJECT_HEALTH = defineStatuses({
  ON_TRACK: { label: "On track", tone: "success" },
  AT_RISK: { label: "At risk", tone: "warning" },
  BLOCKED: { label: "Blocked", tone: "orange" },
  EMERGENCY: { label: "Emergency", tone: "emergency" },
  COMPLETED: { label: "Completed", tone: "info" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const PROJECT_STATUSES = defineStatuses({
  PLANNING: { label: "Planning", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "primary" },
  ON_HOLD: { label: "On hold", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const CLIENT_STATUSES = defineStatuses({
  LEAD: { label: "Lead", tone: "info" },
  ONBOARDING: { label: "Onboarding", tone: "violet" },
  ACTIVE: { label: "Active", tone: "success" },
  PAUSED: { label: "Paused", tone: "warning" },
  CHURNED: { label: "Churned", tone: "neutral" },
});

export const CAMPAIGN_STATUSES = defineStatuses({
  DRAFT: { label: "Draft", tone: "neutral" },
  PLANNED: { label: "Planned", tone: "info" },
  LIVE: { label: "Live", tone: "success" },
  PAUSED: { label: "Paused", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "primary" },
});

export const APPROVAL_STATUSES = defineStatuses({
  NOT_SUBMITTED: { label: "Not submitted", tone: "neutral" },
  PENDING_INTERNAL: { label: "Internal review", tone: "violet" },
  PENDING_CLIENT: { label: "Client review", tone: "info" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
});

export const DELIVERABLE_STAGES = defineStatuses({
  BRIEF: { label: "Brief", tone: "neutral" },
  PRODUCTION: { label: "Production", tone: "primary" },
  INTERNAL_REVIEW: { label: "Internal review", tone: "violet" },
  CLIENT_REVIEW: { label: "Client review", tone: "info" },
  REVISION: { label: "Revision", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  DELIVERED: { label: "Delivered", tone: "success" },
});

export const DELIVERABLE_STAGE_ORDER = Object.keys(DELIVERABLE_STAGES);

export const SLA_STATES = defineStatuses({
  NONE: { label: "No SLA", tone: "neutral" },
  ON_TRACK: { label: "On track", tone: "success" },
  WARNING: { label: "Warning", tone: "warning" },
  CRITICAL: { label: "Critical", tone: "orange" },
  OVERDUE: { label: "Overdue", tone: "danger" },
  EMERGENCY: { label: "Emergency", tone: "emergency" },
  MET: { label: "Met", tone: "success" },
  MISSED: { label: "Missed", tone: "danger" },
});

export const CAPACITY_STATUSES = defineStatuses({
  AVAILABLE: { label: "Available", tone: "success" },
  NORMAL: { label: "Normal", tone: "info" },
  BUSY: { label: "Busy", tone: "warning" },
  OVERLOADED: { label: "Overloaded", tone: "danger" },
  ON_LEAVE: { label: "On leave", tone: "neutral" },
});

export const ATTENDANCE_STATUSES = defineStatuses({
  PRESENT: { label: "Present", tone: "success" },
  LATE: { label: "Late", tone: "warning" },
  ABSENT: { label: "Absent", tone: "danger" },
  ON_LEAVE: { label: "On leave", tone: "neutral" },
  HOLIDAY: { label: "Holiday", tone: "info" },
});

export const WORK_MODES = defineStatuses({
  OFFICE: { label: "Office", tone: "primary" },
  REMOTE: { label: "Remote", tone: "violet" },
});

export const LEAVE_STATUSES = defineStatuses({
  PENDING: { label: "Pending", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const LEAVE_TYPES = defineStatuses({
  ANNUAL: { label: "Annual leave", tone: "primary" },
  SICK: { label: "Sick leave", tone: "danger" },
  UNPAID: { label: "Unpaid leave", tone: "warning" },
  EMERGENCY: { label: "Emergency leave", tone: "emergency" },
  PARENTAL: { label: "Parental leave", tone: "violet" },
});

export const QUOTE_STATUSES = defineStatuses({
  DRAFT: { label: "Draft", tone: "neutral" },
  SENT: { label: "Sent", tone: "info" },
  CHANGES_REQUESTED: { label: "Changes requested", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CONVERTED: { label: "Invoiced", tone: "primary" },
});

export const INVOICE_STATUSES = defineStatuses({
  DRAFT: { label: "Draft", tone: "neutral" },
  SENT: { label: "Sent", tone: "info" },
  PARTIALLY_PAID: { label: "Partially paid", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  OVERDUE: { label: "Overdue", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const PAYMENT_STATUSES = defineStatuses({
  PENDING: { label: "Pending verification", tone: "warning" },
  VERIFIED: { label: "Verified", tone: "info" },
  RECONCILED: { label: "Reconciled", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
});

export const EXPENSE_STATUSES = defineStatuses({
  PENDING: { label: "Pending", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
});

export const PAYROLL_RUN_STATUSES = defineStatuses({
  DRAFT: { label: "Draft", tone: "neutral" },
  APPROVED: { label: "Approved", tone: "info" },
  PAID: { label: "Paid", tone: "success" },
});

export const EMPLOYEE_STATUSES = defineStatuses({
  ACTIVE: { label: "Active", tone: "success" },
  ON_LEAVE: { label: "On leave", tone: "neutral" },
  PROBATION: { label: "Probation", tone: "info" },
  INACTIVE: { label: "Inactive", tone: "neutral" },
});
