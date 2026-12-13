import { useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Activity, BarChart3, Briefcase, CalendarDays, CreditCard, FileBarChart, FolderOpen, LayoutDashboard, ListChecks, Megaphone, MessageSquare, Palette, PenLine, Plus, Receipt } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { CLIENT_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useActivityLogs, useCollection, useEntity, useLookups } from "@/hooks/useData";
import { usePermissions } from "@/hooks/useCurrentUser";
import { useTaskDrawer, useVisibleTasks } from "@/hooks/useInsights";
import { useIsClientVisible, useVisibleCampaigns, useVisibleFiles } from "@/hooks/useScopedData";
import { globalModals } from "@/lib/ui/globalModals";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { MeetingList } from "@/components/calendar/MeetingList/MeetingList";
import { CampaignTable } from "@/components/campaigns/CampaignTable/CampaignTable";
import { FileBrowser } from "@/components/files/FileBrowser/FileBrowser";
import { InvoiceTable } from "@/components/finance/InvoiceTable/InvoiceTable";
import { PaymentActions } from "@/components/finance/PaymentActions/PaymentActions";
import { PaymentTable } from "@/components/finance/PaymentTable/PaymentTable";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { TaskTable } from "@/components/tasks/TaskTable/TaskTable";
import { Button } from "@/components/ui/Button/Button";
import { Menu } from "@/components/ui/Menu/Menu";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { AccessDenied, EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { ClientMessages } from "./components/ClientMessages/ClientMessages";
import { ClientOverview } from "./components/ClientOverview/ClientOverview";
import { ClientPerformance } from "./components/ClientPerformance/ClientPerformance";
import { ClientProjects } from "./components/ClientProjects/ClientProjects";
import { ClientReports } from "./components/ClientReports/ClientReports";
import "./ClientDetailPage.css";

const TAB_DEFS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "projects", label: "Projects", icon: Briefcase },
  { key: "campaigns", label: "Campaigns", icon: Megaphone },
  { key: "tasks", label: "Tasks", icon: ListChecks },
  { key: "content", label: "Content", icon: PenLine },
  { key: "creative", label: "Creative", icon: Palette },
  { key: "files", label: "Files", icon: FolderOpen, anyOf: [P.FILES_VIEW] },
  { key: "meetings", label: "Meetings", icon: CalendarDays },
  { key: "messages", label: "Messages", icon: MessageSquare },
  { key: "invoices", label: "Invoices", icon: Receipt, anyOf: [P.INVOICES_VIEW] },
  { key: "payments", label: "Payments", icon: CreditCard, anyOf: [P.PAYMENTS_VIEW] },
  { key: "performance", label: "Performance", icon: BarChart3 },
  { key: "reports", label: "Reports", icon: FileBarChart, anyOf: [P.FINANCE_PROFITABILITY, P.INVOICES_VIEW] },
  { key: "activity", label: "Activity", icon: Activity, anyOf: [P.ACTIVITY_VIEW] },
];

export default function ClientDetailPage() {
  const { clientId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const client = useEntity("clients", clientId);
  const visible = useIsClientVisible(clientId);
  const { can, canAny } = usePermissions();
  const drawer = useTaskDrawer();
  const { employee } = useLookups();

  const tasks = useVisibleTasks();
  const campaigns = useVisibleCampaigns();
  const files = useVisibleFiles();
  const meetings = useCollection("meetings");
  const invoices = useCollection("invoices");
  const payments = useCollection("payments");
  const logs = useActivityLogs();

  const data = useMemo(() => {
    const clientTasks = tasks.filter((t) => t.clientId === clientId);
    const clientInvoices = invoices.filter((i) => i.clientId === clientId);
    const invoiceIds = new Set(clientInvoices.map((i) => i.id));
    return {
      tasks: clientTasks,
      content: clientTasks.filter((t) => TASK_TYPES[t.type].workspace === "content"),
      creative: clientTasks.filter((t) => TASK_TYPES[t.type].workspace === "creative"),
      campaigns: campaigns.filter((c) => c.clientId === clientId),
      files: files.filter((f) => f.clientId === clientId),
      meetings: meetings.filter((m) => m.clientId === clientId).sort((a, b) => b.startAt.localeCompare(a.startAt)),
      invoices: clientInvoices,
      payments: payments.filter((p) => invoiceIds.has(p.invoiceId)),
      logs: logs.filter((l) => l.clientId === clientId),
    };
  }, [tasks, campaigns, files, meetings, invoices, payments, logs, clientId]);

  if (!client) return <EmptyState title="Client not found" description="It may have been archived or the link is incorrect." />;
  if (!visible) return <AccessDenied description="This client isn't part of your assigned work." />;

  const tabs = TAB_DEFS.filter((t) => !t.anyOf || canAny(t.anyOf));
  const tab = tabs.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview";
  const setTab = (key) => {
    const next = new URLSearchParams(params);
    next.set("tab", key);
    setParams(next, { replace: true });
  };
  const counts = { tasks: data.tasks.length, campaigns: data.campaigns.length, files: data.files.length, invoices: data.invoices.length };
  const openTask = (t) => drawer.open(t.id);

  const createItems = [
    can(P.TASKS_CREATE) && { key: "task", label: "Task", onSelect: () => globalModals.open({ kind: "createTask", defaults: { clientId } }) },
    can(P.PROJECTS_MANAGE) && { key: "project", label: "Project", onSelect: () => globalModals.open({ kind: "createProject", defaults: { clientId } }) },
    can(P.CAMPAIGNS_MANAGE) && { key: "campaign", label: "Campaign", onSelect: () => globalModals.open({ kind: "createCampaign", defaults: { clientId } }) },
    can(P.MEETINGS_SCHEDULE) && { key: "meeting", label: "Meeting", onSelect: () => globalModals.open({ kind: "scheduleMeeting", defaults: { clientId } }) },
    can(P.QUOTES_MANAGE) && { key: "quote", label: "Quote", onSelect: () => globalModals.open({ kind: "createQuote", defaults: { clientId } }) },
    can(P.INVOICES_MANAGE) && { key: "invoice", label: "Invoice", onSelect: () => globalModals.open({ kind: "createInvoice", defaults: { clientId } }) },
  ].filter(Boolean);

  return (
    <div className="page">
      <PageHeader
        title={client.companyName}
        breadcrumbs={[{ label: "Clients", to: "/clients" }, { label: client.companyName }]}
        description={
          <span className="client-detail__sub">
            <StatusBadge map={CLIENT_STATUSES} value={client.status} />
            <span>{client.industry}</span>
            <span>·</span>
            <span>
              {client.city}, {client.country}
            </span>
            <span>·</span>
            <span>AM: {employee.get(client.accountManagerId)?.name ?? "Unassigned"}</span>
          </span>
        }
        actions={
          createItems.length > 0 && (
            <Menu
              trigger={(props) => (
                <Button variant="primary" icon={Plus} {...props}>
                  New
                </Button>
              )}
              items={createItems}
            />
          )
        }
      />
      <Tabs ariaLabel="Client sections" value={tab} onChange={setTab} items={tabs.map((t) => ({ ...t, count: counts[t.key] }))} />

      {tab === "overview" && <ClientOverview client={client} tasks={data.tasks} invoices={data.invoices} />}
      {tab === "projects" && <ClientProjects clientId={client.id} />}
      {tab === "campaigns" && (
        <Panel flush>
          <CampaignTable campaigns={data.campaigns} hideClient onOpen={(c) => navigate(`/campaigns?campaign=${c.id}`)} />
        </Panel>
      )}
      {tab === "tasks" && (
        <Panel flush>
          <TaskTable tasks={data.tasks} onOpen={openTask} hide={["client"]} emptyTitle="No tasks for this client" />
        </Panel>
      )}
      {tab === "content" && (
        <Panel flush title="Content deliverables" subtitle="Copy, scripts, posts and calendars">
          <TaskTable tasks={data.content} onOpen={openTask} hide={["client"]} emptyTitle="No content work" />
        </Panel>
      )}
      {tab === "creative" && (
        <Panel flush title="Creative deliverables" subtitle="Designs, carousels, reels and video">
          <TaskTable tasks={data.creative} onOpen={openTask} hide={["client"]} emptyTitle="No creative work" />
        </Panel>
      )}
      {tab === "files" && (
        <Panel>
          <FileBrowser
            files={data.files}
            uploadContext={can(P.FILES_UPLOAD) && can(P.TASKS_MANAGE) ? { clientId: client.id, projectId: null, taskId: null, category: "DOCUMENT" } : undefined}
            canMarkFinal={() => can(P.TASKS_MANAGE)}
            emptyTitle="No files for this client"
          />
        </Panel>
      )}
      {tab === "meetings" && (
        <Panel
          flush
          title="Meetings"
          actions={
            can(P.MEETINGS_SCHEDULE) && (
              <Button size="sm" icon={Plus} onClick={() => globalModals.open({ kind: "scheduleMeeting", defaults: { clientId } })}>
                Schedule
              </Button>
            )
          }
        >
          <MeetingList meetings={data.meetings} emptyTitle="No meetings with this client" />
        </Panel>
      )}
      {tab === "messages" && <ClientMessages tasks={data.tasks} />}
      {tab === "invoices" && (
        <Panel flush>
          <InvoiceTable invoices={data.invoices} hideClient emptyTitle="No invoices yet" />
        </Panel>
      )}
      {tab === "payments" && (
        <Panel flush>
          <PaymentTable payments={data.payments} actions={(p) => <PaymentActions payment={p} />} />
        </Panel>
      )}
      {tab === "performance" && <ClientPerformance tasks={data.tasks} campaigns={data.campaigns} />}
      {tab === "reports" && <ClientReports client={client} invoices={data.invoices} payments={data.payments} />}
      {tab === "activity" && (
        <Panel>
          <ActivityTimeline logs={data.logs} emptyTitle="No activity recorded for this client" />
        </Panel>
      )}
    </div>
  );
}
