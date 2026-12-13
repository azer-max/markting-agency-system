import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, CheckCircle2, Clock4, FolderOpen, Hourglass, PlayCircle, RotateCcw, Sun, Target } from "lucide-react";
import { PLATFORMS } from "@/config/taskTypes";
import { usePerformanceMap } from "@/hooks/useBusinessInsights";
import { useCollection, useLookups } from "@/hooks/useData";
import { useRequiredUser } from "@/hooks/useCurrentUser";
import { useCapacityMap, useTaskDrawer } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { QUEUE_TABS, useWorkQueue } from "@/hooks/useWorkQueue";
import { evaluateSla } from "@/services/engines";
import { MEETING_TYPE_LABELS } from "@/types";
import { addDays, formatDateTime, formatHours, formatRelative, formatTime, isSameDay } from "@/utils/date";
import { formatPercent } from "@/utils/format";
import { CapacityBar } from "@/components/indicators/CapacityBar/CapacityBar";
import { MetricCard, MetricGrid } from "@/components/metrics/MetricCard/MetricCard";
import { TaskList } from "@/components/tasks/TaskList/TaskList";
import { Panel } from "@/components/ui/Panel/Panel";
import { EmptyState } from "@/components/ui/States/States";
import { Tabs } from "@/components/ui/Tabs/Tabs";
import { EmergencyRail } from "@/components/tasks/EmergencyRail/EmergencyRail";
import "./ProducerDashboard.css";

const COPY = {
  content: { workspace: "/content", workspaceLabel: "Open writing workspace" },
  creative: { workspace: "/creative", workspaceLabel: "Open creative workspace" },
  personal: { workspace: null, workspaceLabel: "" },
};

/** Creator / creative / individual contributor view: my work, my day, my productivity. */
export function ProducerDashboard({ kind }) {
  const user = useRequiredUser();
  const tasks = useCollection("tasks");
  const meetings = useCollection("meetings");
  const files = useCollection("files");
  const capacity = useCapacityMap();
  const perf = usePerformanceMap();
  const { client } = useLookups();
  const { open } = useTaskDrawer();
  const now = useNow();
  const [tab, setTab] = useState("today");

  const mine = useMemo(() => tasks.filter((t) => t.assigneeId === user.id), [tasks, user.id]);
  const q = useWorkQueue(mine);

  const snap = capacity.get(user.id);
  const p = perf.get(user.id);
  const todaysMeetings = meetings.filter((m) => m.attendeeIds.includes(user.id) && isSameDay(m.startAt, now)).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const myFiles = files.filter((f) => f.versions.some((v) => v.uploadedById === user.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const posts = mine.filter((t) => t.publishAt && new Date(t.publishAt) > now && new Date(t.publishAt) < addDays(now, 7)).sort((a, b) => a.publishAt.localeCompare(b.publishAt));
  const nextUp = q.queue[0];
  const copy = COPY[kind];

  return (
    <div className="page">
      <section className="producer-focus">
        <div>
          <p className="producer-focus__eyebrow">Your focus</p>
          {nextUp ? (
            <button type="button" className="producer-focus__task" onClick={() => open(nextUp.id)}>
              <span className="producer-focus__title">{nextUp.title}</span>
              <span className="producer-focus__meta">
                {client.get(nextUp.clientId)?.companyName} · due {formatRelative(nextUp.dueAt, now)} ·{" "}
                {evaluateSla(nextUp, now).state === "ON_TRACK" ? "on track" : evaluateSla(nextUp, now).state.toLowerCase().replace("_", " ")}
              </span>
            </button>
          ) : (
            <p className="producer-focus__title">Your queue is clear — nothing assigned right now.</p>
          )}
        </div>
        {copy.workspace && (
          <Link to={copy.workspace} className="producer-focus__cta">
            {copy.workspaceLabel} <ArrowRight size={14} />
          </Link>
        )}
      </section>

      <MetricGrid columns={6}>
        <MetricCard label="Due today" value={q.today.length} icon={Sun} tone={q.today.length ? "warning" : "success"} />
        <MetricCard label="In progress" value={mine.filter((t) => t.status === "IN_PROGRESS").length} icon={PlayCircle} />
        <MetricCard label="Revisions" value={q.revision.length} icon={RotateCcw} tone={q.revision.length ? "warning" : "success"} />
        <MetricCard label="Waiting approval" value={q.waiting.length} icon={Hourglass} tone="violet" />
        <MetricCard label="Completed (30d)" value={p?.completedLast30 ?? 0} icon={CheckCircle2} tone="success" />
        <MetricCard
          label="Performance score"
          value={p?.score ?? "—"}
          icon={Target}
          tone={(p?.score ?? 0) >= 80 ? "success" : "warning"}
          hint={p ? `${formatPercent(p.onTimeRate)} on time` : undefined}
        />
      </MetricGrid>

      <EmergencyRail tasks={mine} title="Emergency tasks" />

      <div className="layout-grid">
        <div className="span-8 stack">
          <Panel flush>
            <div className="producer-tabs">
              <Tabs
                value={tab}
                onChange={setTab}
                ariaLabel="My work"
                items={QUEUE_TABS.map((t) => ({ ...t, count: t.key === "completed" ? undefined : q[t.key].length }))}
              />
            </div>
            <TaskList tasks={q[tab]} limit={tab === "completed" ? 10 : undefined} showAssignee={false} emptyTitle={tab === "today" ? "Nothing due today" : "Nothing here"} />
          </Panel>
          {kind === "content" && (
            <Panel title="Content calendar" subtitle="Your posts publishing in the next 7 days" icon={CalendarDays} flush link={{ to: "/calendar", label: "Calendar" }}>
              {posts.length === 0 ? (
                <EmptyState compact title="No scheduled posts this week" />
              ) : (
                <ul className="producer-list">
                  {posts.map((t) => (
                    <li key={t.id}>
                      <button type="button" className="producer-list__row" onClick={() => open(t.id)}>
                        <span className="mono producer-list__time">{formatDateTime(t.publishAt)}</span>
                        <span className="truncate">{t.title}</span>
                        <span className="subtle">{t.platform ? PLATFORMS[t.platform].label : ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>
        <div className="span-4 stack">
          <Panel title="My day" icon={Clock4}>
            {snap ? (
              <div className="producer-day">
                <CapacityBar load={snap.today} />
                <p className="subtle producer-day__note">
                  {formatHours(snap.today.capacity)} capacity − {formatHours(snap.today.meetingHours)} meetings ={" "}
                  {formatHours(Math.max(snap.today.capacity - snap.today.meetingHours, 0))} production time
                </p>
              </div>
            ) : null}
            <ul className="producer-list producer-list--plain">
              {todaysMeetings.length === 0 && <li className="subtle">No meetings today.</li>}
              {todaysMeetings.map((m) => (
                <li key={m.id} className="producer-list__row" data-tone={m.type === "DEEP_WORK" ? "violet" : m.type === "CLIENT_CALL" ? "info" : "neutral"}>
                  <span className="mono producer-list__time">
                    {formatTime(m.startAt)}–{formatTime(m.endAt)}
                  </span>
                  <span className="truncate">{m.title}</span>
                  <span className="subtle">{MEETING_TYPE_LABELS[m.type]}</span>
                </li>
              ))}
            </ul>
          </Panel>
          {p && (
            <Panel title="Productivity" subtitle="Last 30 days" icon={Target}>
              <dl className="producer-stats">
                <div>
                  <dt>Completed</dt>
                  <dd>{p.completedLast30}</dd>
                </div>
                <div>
                  <dt>On-time rate</dt>
                  <dd>{formatPercent(p.onTimeRate)}</dd>
                </div>
                <div>
                  <dt>Avg revisions</dt>
                  <dd>{p.avgRevisions.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>Hours logged</dt>
                  <dd>{formatHours(p.hoursLast30)}</dd>
                </div>
                <div>
                  <dt>Estimate accuracy</dt>
                  <dd>{formatPercent(p.estimateAccuracy)}</dd>
                </div>
                <div>
                  <dt>Overdue now</dt>
                  <dd className={p.overdue ? "text-danger" : undefined}>{p.overdue}</dd>
                </div>
              </dl>
            </Panel>
          )}
          {kind !== "content" && (
            <Panel title="Recent assets" icon={FolderOpen} flush link={{ to: "/files", label: "Files" }}>
              {myFiles.length === 0 ? (
                <EmptyState compact title="No uploads yet" />
              ) : (
                <ul className="producer-list">
                  {myFiles.slice(0, 6).map((f) => (
                    <li key={f.id}>
                      <Link to={`/files?file=${f.id}`} className="producer-list__row">
                        <span className="mono producer-list__kind">.{f.kind}</span>
                        <span className="truncate">{f.name}</span>
                        <span className="subtle mono">{f.versions[f.versions.length - 1]?.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
