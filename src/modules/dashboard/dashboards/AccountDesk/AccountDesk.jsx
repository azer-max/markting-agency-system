import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, CalendarClock, CheckCheck, Clock, FileSignature, MessageSquareReply, Receipt, RotateCcw, Sun, Video } from "lucide-react";
import { DELIVERABLE_STAGES, QUOTE_STATUSES } from "@/config/statuses";
import { useActivityLogs, useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { sortByUrgency, useInvoiceSummaries } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { documentTotals, evaluateSla, isTaskOpen } from "@/services/engines";
import { addDays, formatDateTime, formatTime, isSameDay } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import { cx } from "@/utils/classNames";
import { ActivityTimeline } from "@/components/activity/ActivityTimeline/ActivityTimeline";
import { StatusBadge } from "@/components/indicators/StatusBadge/StatusBadge";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { ProjectHealthPanel } from "../../components/ProjectHealthPanel/ProjectHealthPanel";
import "./AccountDesk.css";

const PIPELINE = ["BRIEF", "PRODUCTION", "INTERNAL_REVIEW", "CLIENT_REVIEW", "REVISION", "APPROVED", "DELIVERED"];

/** Account Manager desk: client deliverables, approvals, feedback and commercial follow-ups. */
export function AccountDesk() {
  const user = useRequiredUser();
  const clients = useCollection("clients");
  const tasks = useCollection("tasks");
  const projects = useCollection("projects");
  const meetings = useCollection("meetings");
  const quotes = useCollection("quotes");
  const invoices = useCollection("invoices");
  const logs = useActivityLogs();
  const summaries = useInvoiceSummaries();
  const { client } = useLookups();
  const now = useNow();
  const [stage, setStage] = useState(null);

  const scope = useMemo(() => {
    const mine = clients.filter((c) => c.accountManagerId === user.id);
    const ids = new Set((mine.length ? mine : clients).map((c) => c.id));
    return { ids, count: ids.size };
  }, [clients, user.id]);

  const d = useMemo(() => {
    const clientTasks = tasks.filter((t) => scope.ids.has(t.clientId));
    const open = clientTasks.filter(isTaskOpen);
    const weekAhead = addDays(now, 7);
    const recentDelivered = clientTasks.filter((t) => t.deliverableStage === "DELIVERED" && t.completedAt && now.getTime() - new Date(t.completedAt).getTime() < 14 * 86_400_000);
    return {
      all: [...open, ...recentDelivered],
      today: sortByUrgency(
        open.filter((t) => isSameDay(t.dueAt, now)),
        now,
      ),
      pendingInternal: sortByUrgency(
        open.filter((t) => t.approvalStatus === "PENDING_INTERNAL"),
        now,
      ),
      pendingClient: sortByUrgency(
        clientTasks.filter((t) => t.approvalStatus === "PENDING_CLIENT"),
        now,
      ),
      revisions: sortByUrgency(
        open.filter((t) => t.status === "REVISION"),
        now,
      ),
      upcoming: sortByUrgency(
        open.filter((t) => new Date(t.dueAt) > now && new Date(t.dueAt) <= weekAhead && !isSameDay(t.dueAt, now)),
        now,
      ),
      overdue: sortByUrgency(
        open.filter((t) => ["OVERDUE", "EMERGENCY"].includes(evaluateSla(t, now).state)),
        now,
      ),
    };
  }, [tasks, scope, now]);

  const stageCounts = PIPELINE.map((s) => ({ s, n: d.all.filter((t) => t.deliverableStage === s).length }));
  const myMeetings = meetings
    .filter(
      (m) =>
        m.type === "CLIENT_CALL" &&
        (m.attendeeIds.includes(user.id) || (m.clientId && scope.ids.has(m.clientId))) &&
        new Date(m.endAt) > now &&
        new Date(m.startAt) < addDays(now, 7),
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const openQuotes = quotes.filter((q) => scope.ids.has(q.clientId) && ["DRAFT", "SENT", "CHANGES_REQUESTED", "APPROVED"].includes(q.status));
  const openInvoices = invoices.filter((i) => scope.ids.has(i.clientId) && (summaries.get(i.id)?.balance ?? 0) > 0 && !["DRAFT", "CANCELLED"].includes(i.status));
  const clientLogs = logs.filter((l) => l.clientId && scope.ids.has(l.clientId));
  const myProjectIds = projects.filter((p) => scope.ids.has(p.clientId)).map((p) => p.id);

  return (
    <div className="page">
      <MetricGrid columns={6}>
        <MetricCard label="My clients" value={scope.count} icon={Sun} to="/clients" />
        <MetricCard label="Due today" value={d.today.length} icon={CalendarClock} tone={d.today.length ? "warning" : "success"} />
        <MetricCard
          label="Pending approval"
          value={d.pendingInternal.length}
          icon={CheckCheck}
          tone={d.pendingInternal.length ? "violet" : "success"}
          to="/approvals"
          alert={d.pendingInternal.length > 0}
        />
        <MetricCard label="Awaiting client" value={d.pendingClient.length} icon={MessageSquareReply} tone="info" />
        <MetricCard label="In revision" value={d.revisions.length} icon={RotateCcw} tone={d.revisions.length ? "warning" : "success"} />
        <MetricCard label="Overdue" value={d.overdue.length} icon={Clock} tone={d.overdue.length ? "danger" : "success"} alert={d.overdue.length > 0} />
      </MetricGrid>

      <section className="am-pipeline" aria-label="Deliverable pipeline">
        {stageCounts.map(({ s, n }) => (
          <button
            key={s}
            type="button"
            className={cx("am-pipeline__stage", stage === s && "is-active")}
            data-tone={DELIVERABLE_STAGES[s].tone}
            aria-pressed={stage === s}
            onClick={() => setStage(stage === s ? null : s)}
          >
            <span className="am-pipeline__count">{n}</span>
            <span className="am-pipeline__label">{DELIVERABLE_STAGES[s].label}</span>
          </button>
        ))}
      </section>

      {stage && (
        <Panel
          title={`${DELIVERABLE_STAGES[stage].label} deliverables`}
          flush
          actions={
            <button type="button" className="am-clear" onClick={() => setStage(null)}>
              Clear
            </button>
          }
        >
          <TaskList tasks={d.all.filter((t) => t.deliverableStage === stage)} emptyTitle="No deliverables in this stage" />
        </Panel>
      )}

      <div className="layout-grid">
        <div className="span-8 stack">
          <Panel title="Today's client tasks" icon={Sun} flush>
            <TaskList tasks={d.today} emptyTitle="Nothing due today for your clients" />
          </Panel>
          <div className="layout-grid">
            <div className="span-6">
              <Panel title="Pending internal approval" icon={CheckCheck} flush link={{ to: "/approvals", label: "Review" }}>
                <TaskList tasks={d.pendingInternal} limit={5} showStatus={false} emptyTitle="Review queue is empty" />
              </Panel>
            </div>
            <div className="span-6">
              <Panel title="Pending client feedback" icon={MessageSquareReply} flush>
                <TaskList tasks={d.pendingClient} limit={5} showStatus={false} emptyTitle="Nothing with clients" />
              </Panel>
            </div>
            <div className="span-6">
              <Panel title="Revisions" icon={RotateCcw} flush>
                <TaskList tasks={d.revisions} limit={5} showStatus={false} emptyTitle="No open revisions" />
              </Panel>
            </div>
            <div className="span-6">
              <Panel title="Overdue deliverables" icon={Clock} flush>
                <TaskList tasks={d.overdue} limit={5} emptyTitle="Nothing overdue" />
              </Panel>
            </div>
          </div>
          <Panel title="Upcoming deliverables" subtitle="Next 7 days" icon={CalendarClock} flush link={{ to: "/calendar", label: "Calendar" }}>
            <TaskList tasks={d.upcoming} limit={8} emptyTitle="No deliverables this week" />
          </Panel>
          <ProjectHealthPanel projectIds={myProjectIds} title="My client projects" />
        </div>

        <div className="span-4 stack">
          <Panel title="Client meetings" icon={Video} flush link={{ to: "/calendar", label: "Calendar" }}>
            {myMeetings.length === 0 ? (
              <EmptyState compact title="No client calls this week" />
            ) : (
              <ul className="am-list">
                {myMeetings.slice(0, 5).map((m) => (
                  <li key={m.id} className="am-list__row">
                    <span className="am-list__time mono">{isSameDay(m.startAt, now) ? formatTime(m.startAt) : formatDateTime(m.startAt)}</span>
                    <span className="am-list__main">
                      <span className="truncate">{m.title}</span>
                      <span className="subtle truncate">
                        {m.clientId ? client.get(m.clientId)?.companyName : "Internal"} · {m.location || "No location"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Quotes" icon={FileSignature} flush link={{ to: "/quotes", label: "All quotes" }}>
            {openQuotes.length === 0 ? (
              <EmptyState compact title="No open quotes" />
            ) : (
              <ul className="am-list">
                {openQuotes.slice(0, 5).map((q) => (
                  <li key={q.id}>
                    <Link to={`/quotes/${q.id}`} className="am-list__row">
                      <span className="am-list__main">
                        <span className="truncate">{q.title}</span>
                        <span className="subtle truncate">
                          {q.number} · {client.get(q.clientId)?.companyName}
                        </span>
                      </span>
                      <span className="am-list__end">
                        <span className="mono">{formatMoney(documentTotals(q.items).total)}</span>
                        <StatusBadge map={QUOTE_STATUSES} value={q.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Invoices" subtitle="Outstanding for your clients" icon={Receipt} flush link={{ to: "/invoices", label: "All invoices" }}>
            {openInvoices.length === 0 ? (
              <EmptyState compact title="All paid up" />
            ) : (
              <ul className="am-list">
                {openInvoices.slice(0, 5).map((i) => (
                  <li key={i.id}>
                    <Link to={`/invoices/${i.id}`} className="am-list__row">
                      <span className="am-list__main">
                        <span className="truncate">{client.get(i.clientId)?.companyName}</span>
                        <span className="subtle">{i.number}</span>
                      </span>
                      <span className={cx("mono", summaries.get(i.id)?.status === "OVERDUE" && "text-danger")}>{formatMoney(summaries.get(i.id)?.balance ?? 0)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Client activity" icon={Activity}>
            <ActivityTimeline logs={clientLogs} limit={10} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
