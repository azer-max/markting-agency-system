import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CalendarOff,
  CheckCheck,
  Clock,
  CreditCard,
  FileText,
  FolderOpen,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Palette,
  PenLine,
  PieChart,
  Receipt,
  ScrollText,
  Settings,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { PERMISSIONS as P } from "./permissions";

export const NAVIGATION = [
  {
    label: null,
    items: [{ label: "Dashboard", path: "/", icon: LayoutDashboard, anyOf: [P.DASHBOARD_VIEW] }],
  },
  {
    label: "Work",
    items: [
      { label: "Clients", path: "/clients", icon: Building2, anyOf: [P.CLIENTS_VIEW] },
      { label: "Projects", path: "/projects", icon: Briefcase, anyOf: [P.PROJECTS_VIEW] },
      { label: "Campaigns", path: "/campaigns", icon: Megaphone, anyOf: [P.CAMPAIGNS_VIEW] },
      { label: "Tasks", path: "/tasks", icon: ListChecks, anyOf: [P.TASKS_VIEW_OWN, P.TASKS_VIEW_ALL], badgeKey: "tasks" },
      { label: "Content", path: "/content", icon: PenLine, anyOf: [P.CONTENT_WORKSPACE] },
      { label: "Creative", path: "/creative", icon: Palette, anyOf: [P.CREATIVE_WORKSPACE] },
      { label: "Approvals", path: "/approvals", icon: CheckCheck, anyOf: [P.APPROVALS_REVIEW], badgeKey: "approvals" },
      { label: "Calendar", path: "/calendar", icon: CalendarDays, anyOf: [P.CALENDAR_VIEW] },
      { label: "Files", path: "/files", icon: FolderOpen, anyOf: [P.FILES_VIEW] },
    ],
  },
  {
    label: "People",
    items: [
      { label: "Team", path: "/team", icon: Users, anyOf: [P.TEAM_VIEW] },
      { label: "Attendance", path: "/attendance", icon: Clock, anyOf: [P.ATTENDANCE_SELF, P.ATTENDANCE_VIEW_ALL] },
      { label: "Leave", path: "/leave", icon: CalendarOff, anyOf: [P.LEAVE_REQUEST, P.LEAVE_VIEW_ALL], badgeKey: "leave" },
      { label: "Performance", path: "/performance", icon: Gauge, anyOf: [P.PERFORMANCE_VIEW] },
    ],
  },
  {
    label: "Finance",
    items: [
      { label: "Quotes", path: "/quotes", icon: FileText, anyOf: [P.QUOTES_VIEW] },
      { label: "Invoices", path: "/invoices", icon: Receipt, anyOf: [P.INVOICES_VIEW], badgeKey: "invoices" },
      { label: "Payments", path: "/payments", icon: CreditCard, anyOf: [P.PAYMENTS_VIEW] },
      { label: "Expenses", path: "/expenses", icon: Wallet, anyOf: [P.EXPENSES_VIEW] },
      { label: "Payroll", path: "/payroll", icon: ScrollText, anyOf: [P.PAYROLL_VIEW] },
    ],
  },
  {
    label: "Analytics",
    items: [
      { label: "Agency", path: "/analytics/agency", icon: BarChart3, anyOf: [P.ANALYTICS_VIEW] },
      { label: "Projects", path: "/analytics/projects", icon: Briefcase, anyOf: [P.ANALYTICS_VIEW] },
      { label: "Clients", path: "/analytics/clients", icon: Building2, anyOf: [P.ANALYTICS_VIEW] },
      { label: "Team", path: "/analytics/team", icon: Users, anyOf: [P.ANALYTICS_VIEW] },
      { label: "Profitability", path: "/analytics/profitability", icon: PieChart, anyOf: [P.FINANCE_PROFITABILITY] },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Notifications", path: "/notifications", icon: Bell, anyOf: [P.DASHBOARD_VIEW], badgeKey: "notifications" },
      { label: "Activity", path: "/activity", icon: Activity, anyOf: [P.ACTIVITY_VIEW] },
      { label: "Settings", path: "/settings", icon: Settings, anyOf: [P.SETTINGS_VIEW] },
    ],
  },
];

export const ANALYTICS_VIEWS = {
  agency: { title: "Agency analytics", icon: TrendingUp },
  projects: { title: "Project analytics", icon: Briefcase },
  clients: { title: "Client analytics", icon: Building2 },
  team: { title: "Team analytics", icon: Users },
  profitability: { title: "Profitability", icon: PieChart },
};
