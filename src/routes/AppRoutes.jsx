import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ANALYTICS_VIEWS } from "@/config/navigation";
import { AppLayout } from "@/layouts/AppLayout/AppLayout";
import { LoadingState } from "@/components/ui/States/States";
import { RequirePermission } from "./RequirePermission";

const LoginPage = lazy(() => import("@/modules/auth/LoginPage"));
const DashboardPage = lazy(() => import("@/modules/dashboard/DashboardPage"));
const ClientsPage = lazy(() => import("@/modules/clients/ClientsPage"));
const ClientDetailPage = lazy(() => import("@/modules/clients/ClientDetailPage"));
const ProjectsPage = lazy(() => import("@/modules/projects/ProjectsPage"));
const ProjectDetailPage = lazy(() => import("@/modules/projects/ProjectDetailPage"));
const CampaignsPage = lazy(() => import("@/modules/campaigns/CampaignsPage"));
const TasksPage = lazy(() => import("@/modules/tasks/TasksPage"));
const ContentPage = lazy(() => import("@/modules/content/ContentPage"));
const CreativePage = lazy(() => import("@/modules/creative/CreativePage"));
const ApprovalsPage = lazy(() => import("@/modules/approvals/ApprovalsPage"));
const CalendarPage = lazy(() => import("@/modules/calendar/CalendarPage"));
const FilesPage = lazy(() => import("@/modules/files/FilesPage"));
const TeamPage = lazy(() => import("@/modules/team/TeamPage"));
const EmployeePage = lazy(() => import("@/modules/team/EmployeePage"));
const AttendancePage = lazy(() => import("@/modules/attendance/AttendancePage"));
const LeavePage = lazy(() => import("@/modules/leave/LeavePage"));
const PerformancePage = lazy(() => import("@/modules/performance/PerformancePage"));
const PayrollPage = lazy(() => import("@/modules/payroll/PayrollPage"));
const QuotesPage = lazy(() => import("@/modules/quotes/QuotesPage"));
const QuoteDetailPage = lazy(() => import("@/modules/quotes/QuoteDetailPage"));
const PublicQuotePage = lazy(() => import("@/modules/share/PublicQuotePage"));
const InvoicesPage = lazy(() => import("@/modules/invoices/InvoicesPage"));
const InvoiceDetailPage = lazy(() => import("@/modules/invoices/InvoiceDetailPage"));
const PaymentsPage = lazy(() => import("@/modules/payments/PaymentsPage"));
const ExpensesPage = lazy(() => import("@/modules/expenses/ExpensesPage"));
const AnalyticsPage = lazy(() => import("@/modules/analytics/AnalyticsPage"));
const NotificationsPage = lazy(() => import("@/modules/notifications/NotificationsPage"));
const ActivityPage = lazy(() => import("@/modules/activity/ActivityPage"));
const SettingsPage = lazy(() => import("@/modules/settings/SettingsPage"));
const NotFoundPage = lazy(() => import("@/modules/system/NotFoundPage"));

const guarded = (path, element) => <RequirePermission path={path}>{element}</RequirePermission>;

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/share/quote/:token" element={<PublicQuotePage />} />
        <Route element={<AppLayout />}>
          <Route index element={guarded("/", <DashboardPage />)} />
          <Route path="/clients" element={guarded("/clients", <ClientsPage />)} />
          <Route path="/clients/:clientId" element={guarded("/clients", <ClientDetailPage />)} />
          <Route path="/projects" element={guarded("/projects", <ProjectsPage />)} />
          <Route path="/projects/:projectId" element={guarded("/projects", <ProjectDetailPage />)} />
          <Route path="/campaigns" element={guarded("/campaigns", <CampaignsPage />)} />
          <Route path="/tasks" element={guarded("/tasks", <TasksPage />)} />
          <Route path="/content" element={guarded("/content", <ContentPage />)} />
          <Route path="/creative" element={guarded("/creative", <CreativePage />)} />
          <Route path="/approvals" element={guarded("/approvals", <ApprovalsPage />)} />
          <Route path="/calendar" element={guarded("/calendar", <CalendarPage />)} />
          <Route path="/files" element={guarded("/files", <FilesPage />)} />
          <Route path="/team" element={guarded("/team", <TeamPage />)} />
          <Route path="/team/:employeeId" element={<EmployeePage />} />
          <Route path="/attendance" element={guarded("/attendance", <AttendancePage />)} />
          <Route path="/leave" element={guarded("/leave", <LeavePage />)} />
          <Route path="/performance" element={guarded("/performance", <PerformancePage />)} />
          <Route path="/payroll" element={guarded("/payroll", <PayrollPage />)} />
          <Route path="/quotes" element={guarded("/quotes", <QuotesPage />)} />
          <Route path="/quotes/:quoteId" element={guarded("/quotes", <QuoteDetailPage />)} />
          <Route path="/invoices" element={guarded("/invoices", <InvoicesPage />)} />
          <Route path="/invoices/:invoiceId" element={guarded("/invoices", <InvoiceDetailPage />)} />
          <Route path="/payments" element={guarded("/payments", <PaymentsPage />)} />
          <Route path="/expenses" element={guarded("/expenses", <ExpensesPage />)} />
          <Route path="/analytics" element={<Navigate to="/analytics/agency" replace />} />
          {Object.keys(ANALYTICS_VIEWS).map((key) => (
            <Route key={key} path={`/analytics/${key}`} element={guarded(`/analytics/${key}`, <AnalyticsPage view={key} />)} />
          ))}
          <Route path="/notifications" element={guarded("/notifications", <NotificationsPage />)} />
          <Route path="/activity" element={guarded("/activity", <ActivityPage />)} />
          <Route path="/settings" element={guarded("/settings", <SettingsPage />)} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
