/**
 * Every permission in the system. Roles reference these keys; UI components
 * only ever ask "can the current user do X?" and never check role names.
 * Wildcards are supported: "*" grants everything, "finance.*" grants a namespace.
 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",

  CLIENTS_VIEW: "clients.view",
  CLIENTS_MANAGE: "clients.manage",

  PROJECTS_VIEW: "projects.view",
  PROJECTS_MANAGE: "projects.manage",

  CAMPAIGNS_VIEW: "campaigns.view",
  CAMPAIGNS_MANAGE: "campaigns.manage",

  TASKS_VIEW_OWN: "tasks.view.own",
  TASKS_VIEW_ALL: "tasks.view.all",
  TASKS_CREATE: "tasks.create",
  TASKS_ASSIGN: "tasks.assign",
  TASKS_MANAGE: "tasks.manage",
  TASKS_EMERGENCY: "tasks.emergency",

  CONTENT_WORKSPACE: "workspace.content",
  CREATIVE_WORKSPACE: "workspace.creative",

  APPROVALS_REVIEW: "approvals.review",
  APPROVALS_SEND_TO_CLIENT: "approvals.client",

  FILES_VIEW: "files.view",
  FILES_UPLOAD: "files.upload",

  CALENDAR_VIEW: "calendar.view",
  MEETINGS_SCHEDULE: "meetings.schedule",

  TEAM_VIEW: "team.view",
  TEAM_MANAGE: "team.manage",
  CAPACITY_VIEW: "capacity.view",

  ATTENDANCE_SELF: "attendance.self",
  ATTENDANCE_VIEW_ALL: "attendance.view.all",

  LEAVE_REQUEST: "leave.request",
  LEAVE_VIEW_ALL: "leave.view.all",
  LEAVE_APPROVE: "leave.approve",

  PERFORMANCE_VIEW: "performance.view",

  SALARY_VIEW: "salary.view",
  PAYROLL_VIEW: "payroll.view",
  PAYROLL_MANAGE: "payroll.manage",

  QUOTES_VIEW: "quotes.view",
  QUOTES_MANAGE: "quotes.manage",

  INVOICES_VIEW: "invoices.view",
  INVOICES_MANAGE: "invoices.manage",

  PAYMENTS_VIEW: "payments.view",
  PAYMENTS_RECONCILE: "payments.reconcile",

  EXPENSES_VIEW: "expenses.view",
  EXPENSES_MANAGE: "expenses.manage",

  FINANCE_PROFITABILITY: "finance.profitability",

  ANALYTICS_VIEW: "analytics.view",

  ACTIVITY_VIEW: "activity.view",

  SETTINGS_VIEW: "settings.view",
  SETTINGS_MANAGE: "settings.manage",
};
