import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Columns3, List, Plus } from "lucide-react";
import { PERMISSIONS as P } from "@/config/permissions";
import { PRIORITIES, TASK_STATUSES } from "@/config/statuses";
import { TASK_TYPES } from "@/config/taskTypes";
import { useCollection, useLookups } from "@/hooks/useData";
import { usePermissions, useRequiredUser } from "@/hooks/useCurrentUser";
import { sortByUrgency, useTaskDrawer, useVisibleTasks } from "@/hooks/useInsights";
import { useNow } from "@/hooks/useNow";
import { globalModals } from "@/lib/ui/globalModals";
import { indexTasks, isTaskLocked, isTaskOpen } from "@/services/engines";
import { TaskBoard } from "@/components/tasks/TaskBoard/TaskBoard";
import { TaskTable } from "@/components/tasks/TaskTable/TaskTable";
import { Button } from "@/components/ui/Button/Button";
import { Select } from "@/components/ui/Field/Field";
import { PageHeader } from "@/components/ui/PageHeader/PageHeader";
import { Panel } from "@/components/ui/Panel/Panel";
import { SearchInput } from "@/components/ui/SearchInput/SearchInput";
import { Tabs } from "@/components/ui/Tabs/Tabs";

/** Quick views; each is a predicate over the visible task set. */
const VIEWS = {
  all: { label: "All open", test: (t) => isTaskOpen(t) },
  mine: { label: "My tasks", test: (t, ctx) => t.assigneeId === ctx.userId && isTaskOpen(t) },
  overdue: { label: "Overdue", test: (t, ctx) => isTaskOpen(t) && new Date(t.dueAt) < ctx.now },
  emergency: { label: "Emergency", test: (t) => t.isEmergency && isTaskOpen(t) },
  blocked: { label: "Blocked", test: (t, ctx) => isTaskOpen(t) && (t.status === "BLOCKED" || isTaskLocked(t, ctx.index)) },
  review: { label: "In review", test: (t) => t.status === "IN_REVIEW" },
  unassigned: { label: "Unassigned", test: (t) => !t.assigneeId && isTaskOpen(t), anyOf: [P.TASKS_ASSIGN] },
  done: { label: "Completed", test: (t) => t.status === "COMPLETED" || t.status === "APPROVED" },
};

export default function TasksPage() {
  const user = useRequiredUser();
  const { can, canAny } = usePermissions();
  const [params, setParams] = useSearchParams();
  const drawer = useTaskDrawer();
  const tasks = useVisibleTasks();
  const allTasks = useCollection("tasks");
  const { client, employee } = useLookups();
  const now = useNow();
  const [layout, setLayout] = useState("table");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ clientId: "", assigneeId: "", type: "", priority: "", status: "" });

  const views = Object.entries(VIEWS).filter(([, v]) => !v.anyOf || canAny(v.anyOf));
  const defaultView = can(P.TASKS_VIEW_ALL) ? "all" : "mine";
  const view = VIEWS[params.get("view")] ? params.get("view") : defaultView;
  const setView = (key) => {
    const next = new URLSearchParams(params);
    next.set("view", key);
    setParams(next, { replace: true });
  };
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const index = useMemo(() => indexTasks(allTasks), [allTasks]);
  const ctx = { userId: user.id, now, index };
  const counts = Object.fromEntries(views.map(([k, v]) => [k, tasks.filter((t) => v.test(t, ctx)).length]));

  const filtered = sortByUrgency(
    tasks.filter(
      (t) =>
        VIEWS[view].test(t, ctx) &&
        (!filters.clientId || t.clientId === filters.clientId) &&
        (!filters.assigneeId || t.assigneeId === filters.assigneeId) &&
        (!filters.type || t.type === filters.type) &&
        (!filters.priority || t.priority === filters.priority) &&
        (!filters.status || t.status === filters.status) &&
        (!query || `${t.code} ${t.title} ${client.get(t.clientId)?.companyName ?? ""}`.toLowerCase().includes(query.toLowerCase())),
    ),
    now,
  );

  const clientIds = Array.from(new Set(tasks.map((t) => t.clientId)));
  const assigneeIds = Array.from(new Set(tasks.map((t) => t.assigneeId).filter(Boolean)));
  const open = (t) => drawer.open(t.id);
  const hasFilters = query || Object.values(filters).some(Boolean);

  return (
    <div className="page">
      <PageHeader
        title="Tasks"
        description={`${counts.all ?? counts.mine ?? 0} open · ${counts.overdue} overdue · ${counts.emergency} emergency`}
        actions={
          can(P.TASKS_CREATE) && (
            <Button variant="primary" icon={Plus} onClick={() => globalModals.open({ kind: "createTask" })}>
              New task
            </Button>
          )
        }
      />
      <Tabs ariaLabel="Task views" value={view} onChange={setView} items={views.map(([key, v]) => ({ key, label: v.label, count: counts[key] }))} />
      <div className="toolbar">
        <SearchInput className="toolbar__search" value={query} onChange={setQuery} placeholder="Search by code, title or client" label="Search tasks" />
        <Select value={filters.clientId} onChange={setFilter("clientId")} aria-label="Client">
          <option value="">All clients</option>
          {clientIds.map((id) => (
            <option key={id} value={id}>
              {client.get(id)?.companyName}
            </option>
          ))}
        </Select>
        {can(P.TASKS_VIEW_ALL) && (
          <Select value={filters.assigneeId} onChange={setFilter("assigneeId")} aria-label="Assignee">
            <option value="">All assignees</option>
            {assigneeIds.map((id) => (
              <option key={id} value={id}>
                {employee.get(id)?.name}
              </option>
            ))}
          </Select>
        )}
        <Select value={filters.type} onChange={setFilter("type")} aria-label="Task type">
          <option value="">All types</option>
          {Object.entries(TASK_TYPES).map(([k, t]) => (
            <option key={k} value={k}>
              {t.label}
            </option>
          ))}
        </Select>
        <Select value={filters.priority} onChange={setFilter("priority")} aria-label="Priority">
          <option value="">Any priority</option>
          {Object.entries(PRIORITIES).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </Select>
        {layout === "table" && (
          <Select value={filters.status} onChange={setFilter("status")} aria-label="Status">
            <option value="">Any status</option>
            {Object.entries(TASK_STATUSES).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </Select>
        )}
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setFilters({ clientId: "", assigneeId: "", type: "", priority: "", status: "" });
            }}
          >
            Clear
          </Button>
        )}
        <span className="toolbar__spacer" />
        <Tabs
          variant="segmented"
          ariaLabel="Layout"
          value={layout}
          onChange={setLayout}
          items={[
            { key: "table", label: "Table", icon: List },
            { key: "board", label: "Board", icon: Columns3 },
          ]}
        />
      </div>
      {layout === "board" ? (
        <TaskBoard tasks={filtered} onOpen={open} />
      ) : (
        <Panel flush>
          <TaskTable tasks={filtered} onOpen={open} hide={can(P.TASKS_VIEW_ALL) ? [] : ["assignee"]} emptyTitle={hasFilters ? "No tasks match your filters" : `No ${VIEWS[view].label.toLowerCase()} tasks`} />
        </Panel>
      )}
    </div>
  );
}
