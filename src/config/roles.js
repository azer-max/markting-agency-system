import { PERMISSIONS as P } from "./permissions";

/**
 * Dashboard experiences available to roles. A role points at one of these;
 * new roles can reuse any existing experience without UI changes.
 */

const BASE_EMPLOYEE = [P.DASHBOARD_VIEW, P.TASKS_VIEW_OWN, P.CALENDAR_VIEW, P.FILES_VIEW, P.ATTENDANCE_SELF, P.LEAVE_REQUEST];

const PRODUCTION = [...BASE_EMPLOYEE, P.FILES_UPLOAD, P.CAMPAIGNS_VIEW, P.CLIENTS_VIEW];

export const ROLES = {
  OWNER: {
    label: "Owner",
    description: "Full access to the agency, finance, people and settings.",
    department: "Leadership",
    dashboard: "executive",
    permissions: ["*"],
  },

  PM: {
    label: "Project Manager",
    description: "Operations and delivery: projects, schedules, workload and blockers.",
    department: "Operations",
    dashboard: "operations",
    permissions: [
      ...BASE_EMPLOYEE,
      P.CLIENTS_VIEW,
      "projects.*",
      "campaigns.*",
      "tasks.*",
      P.APPROVALS_REVIEW,
      P.FILES_UPLOAD,
      P.MEETINGS_SCHEDULE,
      P.TEAM_VIEW,
      P.CAPACITY_VIEW,
      P.LEAVE_VIEW_ALL,
      P.PERFORMANCE_VIEW,
      P.ANALYTICS_VIEW,
      P.ACTIVITY_VIEW,
      P.CONTENT_WORKSPACE,
      P.CREATIVE_WORKSPACE,
    ],
  },

  AM: {
    label: "Account Manager",
    description: "Client relationship, briefs, approvals, scope and quotations.",
    department: "Client Services",
    dashboard: "account",
    permissions: [
      ...BASE_EMPLOYEE,
      "clients.*",
      P.PROJECTS_VIEW,
      "campaigns.*",
      P.TASKS_VIEW_ALL,
      P.TASKS_CREATE,
      P.TASKS_ASSIGN,
      P.TASKS_EMERGENCY,
      "approvals.*",
      P.FILES_UPLOAD,
      P.MEETINGS_SCHEDULE,
      P.TEAM_VIEW,
      P.CAPACITY_VIEW,
      "quotes.*",
      P.INVOICES_VIEW,
      P.ACTIVITY_VIEW,
    ],
  },

  COPY: {
    label: "Content Creator",
    description: "Copywriting, scripts, hooks, captions and content calendars.",
    department: "Content",
    dashboard: "content",
    permissions: [...PRODUCTION, P.CONTENT_WORKSPACE],
  },

  CREATIVE: {
    label: "Creative",
    description: "Graphic design and video editing production.",
    department: "Creative",
    dashboard: "creative",
    permissions: [...PRODUCTION, P.CREATIVE_WORKSPACE],
  },

  SOCIAL_MEDIA: {
    label: "Social Media Manager",
    description: "Publishing, community and content calendar.",
    department: "Social",
    dashboard: "content",
    permissions: [...PRODUCTION, P.CONTENT_WORKSPACE, P.TASKS_VIEW_ALL],
  },

  PERFORMANCE_MARKETER: {
    label: "Performance Marketer",
    description: "Paid media, campaign optimisation and reporting.",
    department: "Performance",
    dashboard: "personal",
    permissions: [...PRODUCTION, P.CAMPAIGNS_MANAGE, P.ANALYTICS_VIEW],
  },

  DEVELOPER: {
    label: "Developer",
    description: "Landing pages, tracking and technical delivery.",
    department: "Technology",
    dashboard: "personal",
    permissions: [...PRODUCTION],
  },

  HR: {
    label: "HR & Finance",
    description: "People operations, payroll, invoices, payments and expenses.",
    department: "HR & Finance",
    dashboard: "people",
    permissions: [
      ...BASE_EMPLOYEE,
      P.CLIENTS_VIEW,
      P.PROJECTS_VIEW,
      "team.*",
      P.CAPACITY_VIEW,
      "attendance.*",
      "leave.*",
      P.PERFORMANCE_VIEW,
      P.SALARY_VIEW,
      "payroll.*",
      "quotes.*",
      "invoices.*",
      "payments.*",
      "expenses.*",
      P.FINANCE_PROFITABILITY,
      P.ANALYTICS_VIEW,
      P.ACTIVITY_VIEW,
    ],
  },

  FINANCE: {
    label: "Finance",
    description: "Invoices, payments, expenses and profitability.",
    department: "HR & Finance",
    dashboard: "people",
    permissions: [
      ...BASE_EMPLOYEE,
      P.CLIENTS_VIEW,
      P.PROJECTS_VIEW,
      "quotes.*",
      "invoices.*",
      "payments.*",
      "expenses.*",
      P.FINANCE_PROFITABILITY,
      P.ANALYTICS_VIEW,
    ],
  },

  EMPLOYEE: {
    label: "Employee",
    description: "Default access for staff without a specialised role.",
    department: "General",
    dashboard: "personal",
    permissions: [...BASE_EMPLOYEE],
  },
};

export const ROLE_KEYS = Object.keys(ROLES);

export function getRole(key) {
  return ROLES[key];
}
